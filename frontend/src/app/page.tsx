import { redirect } from 'next/navigation';

/** The root path sends users into the app; AuthGuard routes to login if needed. */
export default function RootPage() {
  redirect('/dashboard');
}
