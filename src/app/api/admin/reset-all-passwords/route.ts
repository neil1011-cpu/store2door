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

    const body = await request.json().catch(() => ({}));
    const { dryRun, confirm, emails } = body;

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

    // 3. Filter Targets
    const targets = (profiles || []).filter(p => {
        const isExcluded = excludedIds.has(p.id) || p.email === 'admin@neilussolutions.com';
        if (isExcluded) return false;
        
        // If specific emails provided, limit to those
        if (emails && Array.isArray(emails) && !emails.includes(p.email)) {
            return false;
        }
        
        return true;
    });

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

    // 4. Process Resets in batches
    const results = {
      successCount: 0,
      failedIds: [] as string[]
    };

    const batchSize = 25;
    for (let i = 0; i < targets.length; i += batchSize) {
      const batch = targets.slice(i, i + batchSize);
      
      await Promise.all(batch.map(async (target) => {
        try {
          const { error: updateError } = await adminClient.auth.admin.updateUserById(target.id, {
            password: defaultPassword,
            app_metadata: { must_change_password: true }
          });
          
          if (updateError) {
              results.failedIds.push(target.id);
          } else {
              results.successCount++;
          }
        } catch (err) {
          results.failedIds.push(target.id);
        }
      }));

      // Small delay between batches to respect rate limits
      if (i + batchSize < targets.length) {
        await new Promise(r => setTimeout(r, 500));
      }
    }

    // 5. Final Audit Log
    await adminClient.from('system_logs').insert({
      log_type: 'bulk_password_reset',
      description: `Mass reset executed by ${caller.email}. Target Count: ${targets.length}, Success: ${results.successCount}, Failed: ${results.failedIds.length}`,
      actor_id: caller.id,
      metadata: { 
        totalAttempted: targets.length,
        success: results.successCount,
        failedCount: results.failedIds.length,
        filteredByEmails: !!emails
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
