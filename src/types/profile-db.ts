export type RoomPhoto = { id: string; label: string; url: string };

export type LoadResult =
  | {
      ok: true;
      profile: Record<string, unknown> | null;
      avatarUrl: string | null;
      roomPhotos: RoomPhoto[];
    }
  | { ok: false; error: string };

export type SaveResult = { ok: true } | { ok: false; error: string };

export type UploadResult =
  | { ok: true; url: string; photo?: RoomPhoto }
  | { ok: false; error: string };
