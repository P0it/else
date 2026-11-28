import { ErrorState } from '@/patterns/ErrorState';
import { ApiError } from '@/lib/api';

/** Shown when the local API is down or a request fails. Explains how to start the server. */
export function ServerError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
   const unreachable = error instanceof ApiError && error.code === 'UNREACHABLE';
   return (
      <ErrorState
         title={unreachable ? '로컬 서버에 연결할 수 없습니다' : '요청을 처리하지 못했습니다'}
         detail={unreachable ? '터미널에서 pnpm dev 로 앱과 로컬 API를 함께 실행하세요.' : error instanceof Error ? error.message : String(error)}
         onRetry={onRetry}
      />
   );
}
