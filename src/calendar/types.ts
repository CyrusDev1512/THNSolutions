/* Lịch (ADR-0145, copy of THN Work): JSON shapes of /api/v1/calendar/. Field names are work.thn's; ids are uuid strings. */

export type CalendarType = { id: string; name: string; color: string }

export type CalendarPerson = { id: string; full_name: string; avatar: string | null; position?: string | null; department_name?: string | null }

export type RsvpStatus = 'accepted' | 'declined' | 'pending'

export type Attendee = { user_id: string; status: RsvpStatus; full_name: string; avatar: string | null }

export type EventAttachment = { id: string; kind: 'file' | 'doc' | 'link'; title: string; url: string; mime_type?: string | null; size?: number | null; document_id?: string | null }

export type CalendarEvent = {
  id: string
  title: string
  description: string | null
  type_id: string | null
  type_name: string | null
  type_color: string | null
  start_at: string
  end_at: string
  all_day: number | boolean
  location: string | null
  meeting_link: string | null
  reminder_minutes: number | null
  created_by: string
  creator_name: string | null
  creator_avatar: string | null
  attendees: Attendee[]
  attachments: EventAttachment[]
  attachment_count: number
  is_owner: number | boolean
  can_edit: number | boolean
  my_status: RsvpStatus | null
}

/** Staged attachment that is sent with POST/PUT (`attachments_add`). `title` is only for display. */
export type StagedAttachment = { kind: 'doc'; document_id: string; title: string } | { kind: 'link'; url: string; title: string }

export type EventBody = {
  title: string
  description: string
  type_id: string | null
  start_at: string
  end_at: string
  all_day: boolean
  location: string
  meeting_link: string
  reminder_minutes: number
  attendee_ids: string[]
  attachments_add: StagedAttachment[]
  removed_attachment_ids?: string[]
}

/** Prefill when creating from the grid (slot / all-day row / month cell). */
export type EventInitial = { start_at: string; end_at: string; all_day?: boolean }
