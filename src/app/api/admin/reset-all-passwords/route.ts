import { NextResponse } from 'next/server';
import { createAdminClient, createClient } from '@/lib/supabase/server';

/**
 * @fileOverview Mass Password Reset API (Admin Only).
 * Resets non-admin passwords to a system default and forces a change.
 */

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user: caller } } = await supabase.auth.getUser();

    if (!caller) return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });

    const adminClient = await createAdminClient();
    const { data: isAdmin } = await supabase.rpc('is_admin');
    const isMaster = caller.email === 'admin@neilussolutions.com';

    if (!isAdmin && !isMaster) {
      return NextResponse.json({ message: 'Access Denied' }, { status: 403 });
    }

    const body = await request.json();
    const { dryRun, confirm } = body;

    const defaultPassword = process.env.DEFAULT_RESET_PASSWORD;
    if (!defaultPassword && !dryRun) {
      return NextResponse.json({ message: 'System default password not configured.' }, { status: 500 });
    }

    // 1. Identify Administrators & Staff to exclude
    const { data: privUsers } = await adminClient
      .from('app_roles')
      .select('user_id')
      .in('role', ['admin', 'staff']);

    const excludedIds = new Set((privUsers || []).map(u => u.user_id));
    excludedIds.add(caller.id);

    // 2. Fetch all profiles (as the source for active users)
    const { data: profiles, error: pError } = await adminClient.from('profiles').select('id, email');
    if (pError) throw pError;

    const targets = (profiles || []).filter(p => !excludedIds.has(p.id) && p.email !== 'admin@neilussolutions.com');

    if (dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        count: targets.length,
        affectedEmails: targets.map(t => t.email)
      });
    }

    if (confirm !== 'RESET') {
      return NextResponse.json({ message: 'Confirmation required.' }, { status: 400 });
    }

    // 3. Process Resets in batches
    const results = {
      successCount: 0,
      failedIds: [] as string[]
    };

    const batchSize = 25;
    for (let i = 0; i < targets.length; i += batchSize) {
      const batch = targets.slice(i, i + batchSize);
      
      await Promise.all(batch.map(async (target) => {
        try {
          await adminClient.auth.admin.updateUserById(target.id, {
            password: defaultPassword,
            user_metadata: { must_change_password: true }
          });
          // supabase.auth.admin.signOut doesn't support forcing signout of all sessions by ID easily in v2 without iterate sessions
          // but we can revoke refreshtokens if needed. metadata check is the primary enforcement.
          results.successCount++;
        } catch (err) {
          results.failedIds.push(target.id);
        }
      }));

      // Small delay between batches to respect rate limits
      if (i + batchSize < targets.length) {
        await new Promise(r => setTimeout(r, 500));
      }
    }

    // 4. Final Audit Log
    await adminClient.from('system_logs').insert({
      log_type: 'bulk_password_reset',
      description: `Mass reset executed by ${caller.email}. Success: ${results.successCount}, Failed: ${results.failedIds.length}`,
      actor_id: caller.id,
      metadata: { 
        totalAttempted: targets.length,
        success: results.successCount,
        failedCount: results.failedIds.length
      }
    });

    return NextResponse.json({
      success: true,
      ...results
    });

  } catch (error: any) {
    console.error('[API:RESET_PASSWORDS] FATAL:', error.message);
    return NextResponse.json({ message: error.message }, { status: 500 });
  }
}
