const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000/api/v1'

type Envelope<T> = { code: number; message: string; data: T }

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) }, ...init })
  const payload = await response.json() as Envelope<T>
  if (!response.ok || payload.code !== 0) throw new Error(payload.message || '请求失败')
  return payload.data
}

export const arcadeApi = {
  guestUser: (nickname: string) => request<{ id: number; nickname: string }>('/users/guest', { method: 'POST', body: JSON.stringify({ nickname }) }),
  createSession: (userId: number, gameCode: string) => request<{ public_id: string }>('/game-sessions', { method: 'POST', body: JSON.stringify({ user_id: userId, game_code: gameCode }) }),
  finishSession: (sessionId: string, score: number, result: string, durationSeconds: number) => request(`/game-sessions/${sessionId}/finish`, { method: 'POST', body: JSON.stringify({ score, result, duration_seconds: durationSeconds }) }),
  leaderboard: (gameCode: string) => request<{ entries: RankingEntry[] }>(`/leaderboards/${gameCode}?limit=10`),
}

export type RankingEntry = { rank: number; user_id: number; nickname: string; score: number }
