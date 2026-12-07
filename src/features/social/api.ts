// Accès aux fonctions sociales (Lot 5) : amis, stories, conversations, défis, signalements, notices.
// Tout passe par des fonctions serveur qui vérifient l'identité (RLS + SECURITY DEFINER) ; chaque réponse est validée par Zod.
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'

const uuid = z.string().uuid()
export const Friend = z.object({ friendship_id: uuid, user_id: uuid, name: z.string(), status: z.enum(['pending', 'accepted', 'blocked']), incoming: z.boolean(), can_view_stories: z.boolean(), blocked_by_me: z.boolean().nullable().transform(v => !!v) })
export type Friend = z.infer<typeof Friend>
export const Story = z.object({ id: uuid, user_id: uuid, name: z.string(), media_url: z.string(), media_type: z.enum(['image', 'video']), created_at: z.string(), expires_at: z.string(), mine: z.boolean() })
export type Story = z.infer<typeof Story>
export const Conversation = z.object({ conversation_id: uuid, title: z.string().nullable(), is_group: z.boolean(), last_at: z.string(), last_text: z.string().nullable(), other_id: uuid.nullable() })
export type Conversation = z.infer<typeof Conversation>
export const Message = z.object({ id: uuid, conversation_id: uuid, sender_id: uuid, content: z.string(), created_at: z.string(), deleted_at: z.string().nullable(), edited_at: z.string().nullable().default(null), is_hidden_by_moderation: z.boolean() })
export type Message = z.infer<typeof Message>
export const Board = z.object({ user_id: uuid, name: z.string(), score: z.number().int(), status: z.string(), me: z.boolean() })
export type Board = z.infer<typeof Board>
export const Notice = z.object({ id: uuid, kind: z.string(), body: z.string(), created_at: z.string(), read_at: z.string().nullable() })
export type Notice = z.infer<typeof Notice>

const fail = (e: unknown): never => { throw new Error(e && typeof e === 'object' && 'message' in e ? String((e as { message: unknown }).message) : 'network') }

export async function myFriends(sb: SupabaseClient): Promise<Friend[]> {
  const { data, error } = await sb.rpc('my_friends'); if (error) fail(error)
  return z.array(Friend).parse(data)
}
export async function requestFriend(sb: SupabaseClient, code: string): Promise<'requested' | 'accepted' | 'already_friends' | 'already_requested' | 'not_found'> {
  const { data, error } = await sb.rpc('request_friend', { p_code: code.trim().toUpperCase() }); if (error) fail(error)
  return z.enum(['requested', 'accepted', 'already_friends', 'already_requested', 'not_found']).parse(data)
}
export async function acceptFriend(sb: SupabaseClient, friendshipId: string): Promise<void> {
  const { error } = await sb.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId); if (error) fail(error)
}
export async function removeFriend(sb: SupabaseClient, friendshipId: string): Promise<void> {
  const { error } = await sb.from('friendships').delete().eq('id', friendshipId); if (error) fail(error)
}
export async function setStoryVisibility(sb: SupabaseClient, friendshipId: string, on: boolean): Promise<void> {
  const { error } = await sb.from('friendships').update({ can_view_stories: on }).eq('id', friendshipId); if (error) fail(error)
}
export async function blockUser(sb: SupabaseClient, userId: string): Promise<void> {
  const { error } = await sb.rpc('block_user', { p_user: userId }); if (error) fail(error)
}

export async function storyFeed(sb: SupabaseClient): Promise<Story[]> {
  const { data, error } = await sb.rpc('story_feed'); if (error) fail(error)
  return z.array(Story).parse(data)
}
/** Publie une story : image redimensionnée sur l'appareil (1080 px max, JPEG), déposée dans le dossier privé de l'autrice. */
export async function postStory(sb: SupabaseClient, uid: string, file: Blob, type: 'image' | 'video'): Promise<void> {
  const ext = type === 'video' ? (file.type === 'video/quicktime' ? 'mov' : 'mp4') : 'jpg'
  const path = uid + '/' + crypto.randomUUID() + '.' + ext
  const up = await sb.storage.from('stories-media').upload(path, file, { contentType: type === 'video' ? file.type : 'image/jpeg', upsert: false })
  if (up.error) fail(up.error)
  const { error } = await sb.from('stories').insert({ media_url: path, media_type: type })
  if (error) { await sb.storage.from('stories-media').remove([path]); fail(error) }
}
export async function deleteStory(sb: SupabaseClient, s: Pick<Story, 'id' | 'media_url'>): Promise<void> {
  const { error } = await sb.from('stories').delete().eq('id', s.id); if (error) fail(error)
  await sb.storage.from('stories-media').remove([s.media_url])
}
/** Adresse temporaire (5 minutes) : le bucket est privé, aucune adresse publique n'existe. */
export async function storyUrl(sb: SupabaseClient, path: string): Promise<string | null> {
  const { data } = await sb.storage.from('stories-media').createSignedUrl(path, 300)
  return data?.signedUrl ?? null
}

export async function myConversations(sb: SupabaseClient): Promise<Conversation[]> {
  const { data, error } = await sb.rpc('my_conversations'); if (error) fail(error)
  return z.array(Conversation).parse(data)
}
export async function startConversation(sb: SupabaseClient, other: string): Promise<string> {
  const { data, error } = await sb.rpc('start_conversation', { p_other: other }); if (error) fail(error)
  return uuid.parse(data)
}
export async function createGroup(sb: SupabaseClient, name: string, members: string[]): Promise<string> {
  const { data, error } = await sb.rpc('create_group', { p_name: name, p_members: members }); if (error) fail(error)
  return uuid.parse(data)
}
export async function messagesOf(sb: SupabaseClient, conv: string): Promise<Message[]> {
  const { data, error } = await sb.from('messages').select('id, conversation_id, sender_id, content, created_at, deleted_at, edited_at, is_hidden_by_moderation').eq('conversation_id', conv).order('created_at', { ascending: true }).limit(300)
  if (error) fail(error)
  return z.array(Message).parse(data)
}
export async function namesOf(sb: SupabaseClient, conv: string): Promise<Record<string, string>> {
  const { data, error } = await sb.rpc('conversation_names', { p_conv: conv }); if (error) fail(error)
  return Object.fromEntries(z.array(z.object({ user_id: uuid, name: z.string() })).parse(data).map(r => [r.user_id, r.name]))
}
export async function sendMessage(sb: SupabaseClient, conv: string, content: string): Promise<void> {
  const text = content.trim().slice(0, 4000); if (!text) return
  const { error } = await sb.from('messages').insert({ conversation_id: conv, content: text }); if (error) fail(error)
}
export async function deleteMessage(sb: SupabaseClient, id: string): Promise<void> {
  const { error } = await sb.from('messages').update({ deleted_at: new Date().toISOString() }).eq('id', id); if (error) fail(error)
}

export const REPORT_REASONS = ['Harcèlement ou intimidation', 'Propos haineux', 'Contenu sexuel ou choquant', 'Arnaque ou spam', 'Fausse identité', 'Autre'] as const
export async function report(sb: SupabaseClient, target: { type: 'story' | 'message' | 'user'; id: string }, reason: string): Promise<void> {
  const r = z.string().trim().min(1).max(1000).parse(reason)
  const { error } = await sb.from('moderation_reports').insert({ target_type: target.type, target_id: target.id, reason: r }); if (error) fail(error)
}

export async function joinChallenge(sb: SupabaseClient, code: string): Promise<string | null> {
  const { data, error } = await sb.rpc('join_challenge', { p_code: code.trim().toUpperCase() }); if (error) fail(error)
  return data === null ? null : uuid.parse(data)
}
export async function challengeBoard(sb: SupabaseClient, id: string): Promise<Board[]> {
  const { data, error } = await sb.rpc('challenge_board', { p_challenge: id }); if (error) fail(error)
  return z.array(Board).parse(data)
}

export async function myNotices(sb: SupabaseClient): Promise<Notice[]> {
  const { data, error } = await sb.from('user_notices').select('id, kind, body, created_at, read_at').order('created_at', { ascending: false }).limit(20)
  if (error) fail(error)
  return z.array(Notice).parse(data)
}
export async function markNoticeRead(sb: SupabaseClient, id: string): Promise<void> {
  await sb.from('user_notices').update({ read_at: new Date().toISOString() }).eq('id', id)
}

/** Réduit une photo à 1080 px de côté au plus (JPEG 0,82), sur l'appareil, avant tout envoi. Retire aussi les métadonnées (GPS…). */
export async function shrinkImage(file: Blob, max = 1080): Promise<Blob> {
  const bmp = await createImageBitmap(file)
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
  const ctx = c.getContext('2d'); if (!ctx) throw new Error('canvas')
  ctx.drawImage(bmp, 0, 0, c.width, c.height)
  return new Promise((res, rej) => c.toBlob(b => (b ? res(b) : rej(new Error('jpeg'))), 'image/jpeg', 0.82))
}

// ---- Invitations par lien
export async function friendInvitePreview(sb: SupabaseClient, code: string): Promise<string | null> {
  const { data, error } = await sb.rpc('friend_invite_preview', { p_code: code }); if (error) fail(error)
  return z.string().nullable().parse(data)
}
export async function acceptFriendInvite(sb: SupabaseClient, code: string): Promise<'accepted' | 'already_friends' | 'not_found'> {
  const { data, error } = await sb.rpc('accept_friend_invite', { p_code: code }); if (error) fail(error)
  return z.enum(['accepted', 'already_friends', 'not_found']).parse(data)
}
export const ChallengePreview = z.object({ id: uuid, title: z.string(), type: z.enum(['streak_7d', 'quiz_5q']), owner_name: z.string(), participants: z.number().int(), joined: z.boolean() })
export type ChallengePreview = z.infer<typeof ChallengePreview>
export async function challengePreview(sb: SupabaseClient, code: string): Promise<ChallengePreview | null> {
  const { data, error } = await sb.rpc('challenge_preview', { p_code: code }); if (error) fail(error)
  const rows = z.array(ChallengePreview).parse(data)
  return rows[0] ?? null
}
export async function editMessage(sb: SupabaseClient, id: string, content: string): Promise<void> {
  const { error } = await sb.rpc('edit_message', { p_id: id, p_content: content.trim().slice(0, 4000) }); if (error) fail(error)
}
