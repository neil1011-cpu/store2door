import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { sendAppEmail, EmailConfig } from '@/lib/integrations/email-service';
import { getSiteOrigin } from '@/lib/utils';

/**
 * @fileOverview Production Email Dispatcher.
 * Refactored to handle multipart/form-data for attachments.
 * Includes automated compliance footer and audit logging.
 */

export async function POST(request: Request) {
    try {
        const formData = await request.formData();
        
        const to = formData.get('to') as string;
        const subject = formData.get('subject') as string;
        const emailBody = formData.get('body') as string;
        const recipientName = formData.get('recipientName') as string;
        
        // Extract attachments
        const files = formData.getAll('attachments') as File[];
        const attachments = await Promise.all(
            files.map(async (file) => ({
                filename: file.name,
                content: Buffer.from(await file.arrayBuffer()),
                contentType: file.type
            }))
        );

        const adminClient = await createAdminClient();

        // 1. Fetch Auth Config from Registry
        const { data: configDoc } = await adminClient
            .from('system_configs')
            .select('config_value')
            .eq('config_key', 'email_config')
            .maybeSingle();
        
        const config = configDoc?.config_value as EmailConfig;
        const origin = getSiteOrigin(request);

        // 2. Automated Compliance Footer (GDPR/CASL/CAN-SPAM)
        const complianceFooter = `
--------------------------------------------------
FromStore2Door Global Logistics
Portmore, St. Catherine, Jamaica
info@fromstore2door.com | (876) 506-9727

This email is intended for ${recipientName || to}. 
You are receiving this because you have an active account or inquiry with FromStore2Door.

To unsubscribe or manage your communication preferences, please sign in to your dashboard at: 
${origin}/account/profile
`;

        const finalBody = `${emailBody}\n\n${complianceFooter}`;

        if (!config?.host || !config?.user || !config?.pass) {
            console.warn('[EMAIL API] SMTP unconfigured. Audit logging simulation.');
            await adminClient.from('sent_emails').insert({
                recipient_email: to,
                recipient_name: recipientName,
                subject,
                body_content: finalBody,
                status: 'simulated'
            });
            return NextResponse.json({ simulated: true, message: 'Registry SMTP missing. Logged as simulation.' });
        }

        // 3. Dispatch
        // If 'to' is a comma-separated string from bulk selection, handle appropriately
        const recipientList = to.includes(',') ? to.split(',').map(e => e.trim()) : to;
        
        await sendAppEmail(config, recipientList, subject, finalBody, attachments);

        // 4. Log Audit
        await adminClient.from('sent_emails').insert({
            recipient_email: to,
            recipient_name: recipientName,
            subject,
            body_content: finalBody,
            status: 'sent'
        });

        return NextResponse.json({ success: true, message: 'Correspondence dispatched.' });

    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Unknown dispatch error';
        console.error('[SMTP DISPATCH ERROR]:', message);
        return NextResponse.json({ message }, { status: 500 });
    }
}
