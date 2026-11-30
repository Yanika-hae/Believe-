// Garde commune des fonctions du Back-Office : JWT valide ET rôle administrateur non suspendu (lu côté serveur).
import { adminClient, HttpError, requireUser } from './http.ts'

export async function requireAdmin(req: Request): Promise<string> {
  const user = await requireUser(req)
  const { data, error } = await adminClient().from('profiles').select('role, is_suspended').eq('id', user.id).single()
  if (error || !data) throw new HttpError(503, 'unavailable')
  if (data.role !== 'admin' || data.is_suspended) throw new HttpError(403, 'forbidden')
  return user.id
}
