export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { adminDb } from '@/lib/firebaseAdmin';
import { requireWorkspaceEventsAccess, requireWorkspaceMember } from '@/lib/serverAuth';
import { canAccessLead, editorStamp, str } from '@/lib/leadValidation';
import { isDateString } from '@/lib/crmPlanner';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

const EVENT_STATUSES = ['active', 'completed', 'archived'] as const;
type EventStatus = (typeof EVENT_STATUSES)[number];

function isEventStatus(v: unknown): v is EventStatus {
  return typeof v === 'string' && (EVENT_STATUSES as readonly string[]).includes(v);
}

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: corsHeaders });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: corsHeaders });
}

export async function GET(req: NextRequest) {
  try {
    const auth = await requireWorkspaceMember(req, corsHeaders);
    if (auth.response) return auth.response;
    const { workspaceId } = auth.context;

    const snap = await adminDb
      .collection('events')
      .where('workspaceId', '==', workspaceId)
      .limit(500)
      .get();

    const events = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));

    return json({ success: true, count: events.length, events });
  } catch (error) {
    console.error('[API /events GET] Error:', error);
    return json({ error: 'Failed to fetch events' }, 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const auth = await requireWorkspaceEventsAccess(req, corsHeaders);
    if (auth.response) return auth.response;
    const { uid, email, role, workspaceId } = auth.context;
    const actorName = auth.context.profile?.name || email.split('@')[0] || 'Workspace Member';

    const body = (await req.json()) as Record<string, unknown>;
    const name = str(body?.name, 200);
    if (!name) return json({ error: 'Event name is required.' }, 400);

    const rawDate = body?.eventDate;
    const eventDate = rawDate === null || rawDate === '' || rawDate === undefined ? null : str(rawDate, 20);
    if (eventDate && !isDateString(eventDate)) {
      return json({ error: 'eventDate must be YYYY-MM-DD.' }, 400);
    }

    let existing: Record<string, unknown> | null = null;
    let eventId = '';
    if (typeof body?.id === 'string' && body.id) {
      const snap = await adminDb.collection('events').doc(body.id).get();
      if (snap.exists) {
        if (snap.data()?.workspaceId !== workspaceId) {
          return json({ error: 'Event not found' }, 404);
        }
        existing = snap.data() as Record<string, unknown>;
        eventId = snap.id;
      }
    }
    if (!eventId) eventId = `evt_${randomUUID()}`;

    let defaultSequenceId: string | null = null;
    let defaultSequenceName: string | null = null;
    if (body?.defaultSequenceId) {
      const seqSnap = await adminDb.collection('sequences').doc(String(body.defaultSequenceId)).get();
      const seq = seqSnap.data();
      if (!seqSnap.exists || !seq || seq.workspaceId !== workspaceId) {
        return json({ error: 'Unknown default sequence.' }, 400);
      }
      defaultSequenceId = seqSnap.id;
      defaultSequenceName = typeof seq.name === 'string' ? seq.name : null;
    } else if (body?.defaultSequenceId === null || body?.defaultSequenceId === '') {
      defaultSequenceId = null;
      defaultSequenceName = null;
    } else if (existing) {
      defaultSequenceId = typeof existing.defaultSequenceId === 'string' ? existing.defaultSequenceId : null;
      defaultSequenceName = typeof existing.defaultSequenceName === 'string' ? existing.defaultSequenceName : null;
    }

    const status: EventStatus = isEventStatus(body?.status)
      ? body.status
      : isEventStatus(existing?.status)
        ? existing.status
        : 'active';

    const now = new Date().toISOString();
    const eventData: Record<string, unknown> = {
      id: eventId,
      name,
      eventDate: rawDate === undefined && existing ? (existing.eventDate ?? null) : eventDate,
      location:
        body?.location === undefined && existing
          ? (existing.location ?? null)
          : (str(body?.location, 200) || null),
      description:
        body?.description === undefined && existing
          ? (existing.description ?? null)
          : (str(body?.description, 1000) || null),
      defaultSequenceId,
      defaultSequenceName,
      status,
      workspaceId,
      createdBy: existing ? (existing.createdBy ?? null) : email,
      createdByUid: existing ? (existing.createdByUid ?? null) : uid,
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      ...editorStamp({ uid, email, name: actorName, role }),
    };

    await adminDb.collection('events').doc(eventId).set(eventData, { merge: true });

    // If an existing event was renamed, keep the denormalized eventName in sync on workspace leads.
    const updatedLeads: Record<string, unknown>[] = [];
    if (existing && existing.name !== name) {
      const leadsSnap = await adminDb
        .collection('leads')
        .where('workspaceId', '==', workspaceId)
        .where('eventId', '==', eventId)
        .get();
      for (let i = 0; i < leadsSnap.docs.length; i += 400) {
        const batch = adminDb.batch();
        const chunk = leadsSnap.docs.slice(i, i + 400);
        chunk.forEach((d) => {
          batch.update(d.ref, { eventName: name, updatedAt: now });
          const data = d.data();
          if (canAccessLead(data, { uid, role, workspaceId })) {
            updatedLeads.push({ id: d.id, eventId, eventName: name, updatedAt: now });
          }
        });
        await batch.commit();
      }
    }

    return json(
      {
        success: true,
        message: 'Event saved successfully',
        event: eventData,
        leads: updatedLeads,
      },
      existing ? 200 : 201
    );
  } catch (error) {
    console.error('[API /events POST] Error:', error);
    return json({ error: 'Failed to save event' }, 500);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const auth = await requireWorkspaceEventsAccess(req, corsHeaders);
    if (auth.response) return auth.response;
    const { uid, role, workspaceId } = auth.context;

    const id = new URL(req.url).searchParams.get('id');
    if (!id) return json({ error: 'Event id required' }, 400);

    const ref = adminDb.collection('events').doc(id);
    const snap = await ref.get();
    const data = snap.data();
    if (!snap.exists || !data || data.workspaceId !== workspaceId) {
      return json({ error: 'Event not found' }, 404);
    }

    if (role !== 'admin' && data.createdByUid !== uid) {
      return json({ error: 'Forbidden: only admins or the event creator can delete this event.' }, 403);
    }

    // Detach the event from its leads so leads remain in All Leads safely.
    const now = new Date().toISOString();
    const leadsSnap = await adminDb
      .collection('leads')
      .where('workspaceId', '==', workspaceId)
      .where('eventId', '==', id)
      .get();

    const updatedLeads: Record<string, unknown>[] = [];
    for (let i = 0; i < leadsSnap.docs.length; i += 400) {
      const batch = adminDb.batch();
      leadsSnap.docs.slice(i, i + 400).forEach((d) => {
        batch.update(d.ref, { eventId: null, eventName: null, updatedAt: now });
        if (canAccessLead(d.data(), { uid, role, workspaceId })) {
          updatedLeads.push({ id: d.id, eventId: null, eventName: null, updatedAt: now });
        }
      });
      await batch.commit();
    }

    await ref.delete();

    return json({
      success: true,
      message: 'Event deleted',
      deletedEventIds: [id],
      leads: updatedLeads,
    });
  } catch (error) {
    console.error('[API /events DELETE] Error:', error);
    return json({ error: 'Failed to delete event' }, 500);
  }
}
