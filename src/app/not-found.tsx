import Redirect from '@/components/Redirect';

/** 없는 경로는 홈으로 보낸다 */
export default function NotFound() {
  return <Redirect to="/" />;
}
