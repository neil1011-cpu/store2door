import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';

/**
 * @fileOverview Secure User Password Update API.
 * Validates new credentials and clears the must_change_password flag in app_metadata.
 */
export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user: caller } } = await supabase.auth.getUser();

    if (!caller) {
      return NextResponse.json({ message: 'Authentication required.' }, { status: 401 });
    }

    const body = await request.json();
    const { newPassword } = body;

    const defaultPassword = process.env.DEFAULT_RESET_PASSWORD;

    // 1. Validation Logic
    if (!newPassword || newPassword.length < 10) {
      return NextResponse.json({ message: 'Password must be at least 10 characters.' }, { status: 400 });
    }

    if (defaultPassword && newPassword === defaultPassword) {
      return NextResponse.json({ message: 'Security Policy: New password cannot be the system default.' }, { status: 400 });
    }

    const adminClient = await createAdminClient();

    // 2. Execute Identity Update
    const { error } = await adminClient.auth.admin.updateUserById(caller.id, {
      password: newPassword,
      app_metadata: { must_change_password: false }
    });

    if (error) {
      console.error('[AUTH:CHANGE_PASSWORD] Update error:', error.message);
      return NextResponse.json({ message: 'Failed to update credentials. Please contact support.' }, { status: 500 });
    }

    return NextResponse.json({ success: true, message: 'Identity secured successfully.' });
  } catch (err: any) {
    console.error('[API:AUTH:CHANGE_PASSWORD] FATAL:', err.message);
    return NextResponse.json({ message: 'An internal server error occurred.' }, { status: 500 });
  }
}
