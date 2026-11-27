'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Lock, Loader2, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useSupabase } from '@/components/supabase-provider';
import { useToast } from '@/hooks/use-toast';
import { useRouter } from 'next/navigation';

/**
 * @fileOverview Forced Password Change Interface.
 * Requirement: Min 10 characters, must differ from system default.
 */
export default function ChangePasswordPage() {
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [isUpdating, setIsUpdating] = useState(false);
    const { supabase, user } = useSupabase();
    const { toast } = useToast();
    const router = useRouter();

    const handleUpdate = async () => {
        if (password.length < 10) {
            toast({ title: "Security Alert", description: "Password must be at least 10 characters.", variant: "destructive" });
            return;
        }
        if (password !== confirm) {
            toast({ title: "Verification Error", description: "Passwords do not match.", variant: "destructive" });
            return;
        }

        setIsUpdating(true);
        try {
            const res = await fetch('/api/auth/change-password', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ newPassword: password })
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Identity update failed.');

            // Refresh local session to update app_metadata cache
            await supabase.auth.refreshSession();

            toast({ title: "Security Updated", description: "Your account is now secured." });
            
            // Redirect to dashboard
            router.push('/account');
            router.refresh();
        } catch (error: any) {
            toast({ title: "Update Failed", description: error.message, variant: "destructive" });
        } finally {
            setIsUpdating(false);
        }
    };

    if (!user) return null;

    return (
        <div className="container mx-auto py-24 px-4 flex justify-center items-center min-h-[80vh]">
            <Card className="w-full max-w-md shadow-2xl border-primary/20">
                <CardHeader className="text-center space-y-2 pb-8 bg-primary/5">
                    <div className="mx-auto bg-orange-100 w-16 h-16 rounded-2xl flex items-center justify-center mb-2">
                        <Lock className="h-8 w-8 text-orange-600" />
                    </div>
                    <CardTitle className="text-2xl font-black italic uppercase tracking-tighter">Secure Your Account</CardTitle>
                    <CardDescription className="font-bold text-[10px] uppercase tracking-widest text-muted-foreground">
                        A password reset was required by an administrator.
                    </CardDescription>
                </CardHeader>
                <CardContent className="pt-8 space-y-6">
                    <div className="p-4 bg-muted/50 rounded-xl border border-dashed flex gap-4">
                        <ShieldAlert className="h-5 w-5 text-primary shrink-0" />
                        <p className="text-[11px] font-bold leading-relaxed uppercase tracking-tight">
                            Define a new access key (Min 10 characters). This must be unique and different from the default password.
                        </p>
                    </div>

                    <div className="space-y-4">
                        <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase opacity-60">New Access Key</Label>
                            <Input 
                                type="password" 
                                placeholder="••••••••••" 
                                value={password} 
                                onChange={e => setPassword(e.target.value)} 
                                className="h-12 border-2" 
                            />
                        </div>
                        <div className="space-y-2">
                            <Label className="text-[10px] font-bold uppercase opacity-60">Confirm Verification</Label>
                            <Input 
                                type="password" 
                                placeholder="••••••••••" 
                                value={confirm} 
                                onChange={e => setConfirm(e.target.value)} 
                                className="h-12 border-2" 
                            />
                        </div>
                    </div>
                </CardContent>
                <CardFooter className="pb-8">
                    <Button onClick={handleUpdate} disabled={isUpdating} className="w-full h-14 text-lg font-black uppercase italic shadow-xl">
                        {isUpdating ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <CheckCircle2 className="mr-2 h-6 w-6" />} 
                        Secure Identity
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}
