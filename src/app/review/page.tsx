'use client';

import Redirect from '@/components/Redirect';
import ReviewView from '@/components/ReviewView';
import { useInterview } from '@/context/InterviewContext';
import { useTrackOnce } from '@/lib/analytics';

/** 방금 끝낸 면접 다시 보기. 화면 내용은 ReviewView */
export default function ReviewPage() {
  const { ready, session } = useInterview();
  useTrackOnce('review_view', ready && !!session);
  if (!ready) return null;
  if (!session) return <Redirect to="/setup" />;
  return <ReviewView session={session} />;
}
