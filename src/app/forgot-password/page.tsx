'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { Loader2, ArrowLeft, Mail, ShieldAlert, AlertCircle } from 'lucide-react';
import { useSupabase } from '@/components/supabase-provider';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

const formSchema = z.object({
  email: z.string().email({ message: 'Enter a valid registered email.' }),
});

export default function ForgotPasswordPage() {
  const { toast } = useToast();
  const { supabase } = useSupabase();
  const [loading, setLoading] = useState(false);
  const [isSent, setIsSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown > 0) {
      const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [cooldown]);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: z.infer<typeof formSchema>) => {
    setLoading(true);
    try {
        const redirectTo = `${window.location.origin}/auth/callback`;
        
        const { error } = await supabase.auth.resetPasswordForEmail(values.email, {
            redirectTo
        });

        if (error) throw error;

        setIsSent(true);
        setCooldown(60);
        toast({ title: 'Request Processed', description: 'If that email has an account, a reset link has been sent.' });
    } catch (error: any) {
        toast({ 
            title: 'Request Denied', 
            description: error.message, 
            variant: 'destructive' 
        });
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="container mx-auto py-24 px-4 flex justify-center items-center min-h-[70vh]">
      <Card className="w-full max-w-md shadow-2xl border-none">
        <CardHeader className="text-center space-y-2 pb-8">
            <div className="mx-auto bg-primary/10 w-16 h-16 rounded-2xl flex items-center justify-center mb-2"><Mail className="h-8 w-8 text-primary" /></div>
            <CardTitle className="text-3xl font-black italic uppercase tracking-tighter">Security Protocol</CardTitle>
            <CardDescription className="font-bold text-[10px] uppercase tracking-widest text-muted-foreground">Request access key restoration.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {!isSent ? (
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                <FormField control={form.control} name="email" render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-[10px] font-bold uppercase opacity-60">Verified Identity Email</FormLabel>
                      <FormControl><Input placeholder="you@example.com" {...field} className="h-12 border-2" /></FormControl>
                      <FormMessage />
                    </FormItem>
                )}/>
                <Button type="submit" size="lg" className="w-full h-14 text-lg font-black uppercase italic shadow-xl" disabled={loading || cooldown > 0}>
                   {loading ? <><Loader2 className="mr-2 h-6 w-6 animate-spin" /> Authorizing...</> : cooldown > 0 ? `Wait ${cooldown}s` : 'Dispatch Reset Link'}
                </Button>
              </form>
            </Form>
          ) : (
            <div className="py-8 text-center space-y-6">
               <div className="bg-green-50 border-2 border-dashed border-green-200 p-6 rounded-2xl">
                 <ShieldAlert className="h-10 w-10 text-green-600 mx-auto mb-4" />
                 <p className="text-sm font-bold uppercase tracking-tight text-green-800">Dispatch Successful</p>
                 <p className="text-xs text-green-700/70 font-medium leading-relaxed mt-2">If that email has an account, a reset link has been sent. Follow the instructions to define your new access key.</p>
               </div>
               <div className="space-y-3">
                 <Button variant="outline" className="w-full h-12 font-black uppercase italic border-2" asChild><Link href="/signin">Return to Sign In</Link></Button>
                 <Button variant="ghost" className="w-full text-xs font-bold uppercase" onClick={() => setIsSent(false)} disabled={cooldown > 0}>
                   {cooldown > 0 ? `Resend in ${cooldown}s` : 'Try another email'}
                 </Button>
               </div>
            </div>
          )}
          <div className="pt-6 text-center border-t border-dashed"><Link href="/signin" className="text-xs font-bold text-primary hover:underline uppercase tracking-widest flex items-center justify-center gap-2"><ArrowLeft className="h-3 w-3" /> Back to Secure Entry</Link></div>
        </CardContent>
      </Card>
    </div>
  );
}
