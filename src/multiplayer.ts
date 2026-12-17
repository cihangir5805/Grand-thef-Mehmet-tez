import { createClient, type RealtimeChannel } from '@supabase/supabase-js';

// These are public client settings, safe to ship in a browser build. Environment variables may override them.
const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || 'https://dbrcyyeglrautzplcdkl.supabase.co';
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) || 'sb_publishable_aNRohc19h8YexEHEF6MGhQ_aE2NZtC3';
export const multiplayerReady = Boolean(url && key);
export const supabase = multiplayerReady ? createClient(url!, key!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;

export type RoomRow = { id: string; name: string; max_players: number; created_at: string };
export type PlayerMove = { user_id: string; display_name: string; character_id: string; x: number; y: number; z: number; rotation: number };
let activeChannel: RealtimeChannel | null = null;
let currentUserId = '';

export async function ensurePlayer(displayName: string) {
  if (!supabase) throw new Error('Supabase ayarları bulunamadı.');
  let { data: { session } } = await supabase.auth.getSession();
  if (!session) {
    const { data, error } = await supabase.auth.signInAnonymously({ options: { data: { display_name: displayName } } });
    if (error) throw new Error('Misafir girişi açılamadı. Supabase Auth ayarlarında Anonymous Sign-Ins etkin olmalı. ' + error.message);
    session = data.session;
  }
  if (!session) throw new Error('Oyuncu oturumu oluşturulamadı.');
  currentUserId = session.user.id;
  const { error } = await supabase.from('profiles').upsert({ id: currentUserId, display_name: displayName });
  if (error) throw error;
  return currentUserId;
}

export async function getRooms(): Promise<Array<RoomRow & { player_count: number; taken: string[] }>> {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const { data: rooms, error } = await supabase.from('rooms').select('id,name,max_players,created_at').order('created_at', { ascending: false }).limit(30);
  if (error) throw error;
  const { data: players, error: playerError } = await supabase.from('room_players').select('room_id,character_id');
  if (playerError) throw playerError;
  return (rooms ?? []).map((room) => {
    const members = (players ?? []).filter((p) => p.room_id === room.id);
    return { ...room, player_count: members.length, taken: members.map((p) => p.character_id) };
  }).filter((room) => room.player_count < room.max_players);
}

export async function createRoom(name: string, characterId: string) {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const { data, error } = await supabase.rpc('create_room', { p_name: name });
  if (error) throw error;
  await joinRoom(String(data), characterId);
  return String(data);
}

export async function joinRoom(roomId: string, characterId: string) {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  const { error } = await supabase.rpc('join_room', { p_room_id: roomId, p_character_id: characterId });
  if (error) throw error;
  return roomId;
}

export async function connectRoom(
  roomId: string,
  characterId: string,
  displayName: string,
  onMove: (move: PlayerMove) => void,
  onPlayers: (players: PlayerMove[]) => void
) {
  if (!supabase) throw new Error('Supabase bağlantısı yapılandırılmamış.');
  if (activeChannel) await supabase.removeChannel(activeChannel);
  const channel = supabase.channel('room:' + roomId, {
    config: { private: true, presence: { key: currentUserId } }
  });
  channel.on('broadcast', { event: 'player_move' }, ({ payload }) => {
    if (payload?.user_id !== currentUserId) onMove(payload as PlayerMove);
  });
  channel.on('presence', { event: 'sync' }, () => {
    const state = channel.presenceState<PlayerMove>();
    const players = Object.values(state).flat().filter((p) => p.user_id !== currentUserId);
    onPlayers(players);
  });
  await new Promise<void>((resolve, reject) => {
    channel.subscribe(async (status, err) => {
      if (status === 'SUBSCRIBED') {
        const tracked = await channel.track({
          user_id: currentUserId, display_name: displayName, character_id: characterId,
          x: 0, y: 0, z: 0, rotation: 0
        });
        if (tracked !== 'ok') reject(new Error('Oyuncu durumu yayınlanamadı: ' + String(tracked))); else resolve();
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        reject(err ?? new Error('Oda bağlantısı kurulamadı.'));
      }
    });
  });
  activeChannel = channel;
}

export async function sendPosition(move: PlayerMove) {
  if (!activeChannel) return;
  await activeChannel.send({ type: 'broadcast', event: 'player_move', payload: { ...move, user_id: currentUserId } });
}

export async function leaveRoom() {
  if (supabase && activeChannel) {
    await supabase.removeChannel(activeChannel);
    activeChannel = null;
  }
  if (supabase) await supabase.rpc('leave_room');
}