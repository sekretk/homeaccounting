import { redirect } from 'next/navigation';

/** The app opens on Expenses (the everyday screen). */
export default function Home() {
  redirect('/expenses');
}
