import { toast } from 'sonner';

/** Real local action: copy text and report the actual outcome (never claims success on failure). */
export async function copyText(text: string, what = '내용') {
   try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable');
      await navigator.clipboard.writeText(text);
      toast(`${what}을(를) 클립보드에 복사했습니다`);
      return true;
   } catch {
      toast(`${what}을(를) 복사하지 못했습니다. 브라우저 권한을 확인하세요.`);
      return false;
   }
}
