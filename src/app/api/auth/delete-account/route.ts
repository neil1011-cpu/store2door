import { NextResponse } from 'next/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';

/**
 * @fileOverview Secure Self-Service Account Deletion API.
 * Allows authenticated users to permanently purge their own identity and associated logistics data.
 */

export async function POST() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ message: 'Authentication required' }, { status: 401 });
    }

    // Protection: Prevent master admin from deleting themselves via this standard route
    if (user.email === 'admin@neilussolutions.com') {
      return NextResponse.json({ message: 'The master administrator identity is immutable.' }, { status: 403 });
    }

    const adminClient = await createAdminClient();

    // 1. Audit Log: Record the deletion event before purging the records
    await adminClient.from('system_logs').insert({
        log_type: 'self_account_purge',
        description: `User ${user.email} initiated self-deletion protocol.`,
        actor_id: user.id
    });

    // 2. Execute Purge
    // Note: The database schema (v5.3) is configured with ON DELETE CASCADE.
    // Deleting the auth user will automatically remove profiles, shipments, pre-alerts, and addresses.
    const { error } = await adminClient.auth.admin.deleteUser(user.id);

    if (error) {
      console.error('[AUTH_DELETE_FAIL]', error);
      throw error;
    }

    return NextResponse.json({ 
        success: true, 
        message: 'Identity successfully purged from the universal registry.' 
    });

  } catch (error: any) {
    console.error('[API:AUTH:DELETE-ACCOUNT] FATAL:', error.message);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
