import path from 'node:path';

/** Import allowlist (PRD: validate media types). Anything else is not listed or imported. */
const EXT: Record<string, 'image' | 'video' | 'audio'> = {
   '.jpg': 'image',
   '.jpeg': 'image',
   '.png': 'image',
   '.webp': 'image',
   '.heic': 'image',
   '.gif': 'image',
   '.mp4': 'video',
   '.mov': 'video',
   '.m4v': 'video',
   '.mkv': 'video',
   '.webm': 'video',
   '.avi': 'video',
   '.mp3': 'audio',
   '.wav': 'audio',
   '.m4a': 'audio',
   '.aac': 'audio',
   '.flac': 'audio',
   '.ogg': 'audio',
};

export function mediaKindOf(file: string) {
   return EXT[path.extname(file).toLowerCase()];
}
