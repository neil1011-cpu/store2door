'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Loader2, Send, History, PlusCircle, AlertCircle, CheckCircle2, Eye, Mail, User, Trash2, Paperclip, X, FileText, ChevronRight, Layout } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import Link from 'next/link';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger, DialogClose } from '@/components/ui/dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
    AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useSupabase } from '@/components/supabase-provider';
import { cn, getSiteOrigin } from '@/lib/utils';

type SentEmail = {
    id: string;
    recipient_email: string;
    recipient_name: string;
    subject: string;
    body_content: string;
    status: 'sent' | 'simulated' | 'failed';
    sent_at: string;
};

const MAX_ATTACHMENT_SIZE = 1024 * 1024 * 1024; // 1 GB

export default function CommunicationsPage() {
    const { toast } = useToast();
    const { supabase } = useSupabase();
    
    const [isComposeOpen, setIsComposeOpen] = useState(false);
    const [composeRecipient, setComposeRecipient] = useState('');
    const [customEmail, setCustomEmail] = useState('');
    const [composeSubject, setComposeSubject] = useState('');
    const [composeBody, setComposeBody] = useState('');
    const [attachments, setAttachments] = useState<File[]>([]);
    const [isComposing, setIsComposing] = useState(false);
    const [composerMode, setComposerMode] = useState<'edit' | 'preview'>('edit');
    
    const [users, setUsers] = useState<any[]>([]);
    const [sentEmails, setSentEmails] = useState<SentEmail[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const [viewingEmail, setViewingEmail] = useState<SentEmail | null>(null);
    const [isDeleting, setIsDeleting] = useState<string | null>(null);

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const [usersRes, emailsRes] = await Promise.all([
                supabase.from('profiles').select('*').order('full_name', { ascending: true }),
                supabase.from('sent_emails').select('*').order('sent_at', { ascending: false })
            ]);

            setUsers(usersRes.data || []);
            setSentEmails(emailsRes.data || []);
        } catch (error: any) {
            console.error('Fetch error:', error);
            toast({ title: 'Sync Failure', description: 'Could not load registry records.', variant: 'destructive' });
        } finally {
            setIsLoading(false);
        }
    };

    const totalAttachmentSize = useMemo(() => {
        return attachments.reduce((sum, file) => sum + file.size, 0);
    }, [attachments]);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        const newTotalSize = totalAttachmentSize + files.reduce((sum, f) => sum + f.size, 0);

        if (newTotalSize > MAX_ATTACHMENT_SIZE) {
            toast({ 
                title: "Limit Exceeded", 
                description: "Total attachment size cannot exceed 1 GB.", 
                variant: "destructive" 
            });
            return;
        }

        setAttachments(prev => [...prev, ...files]);
    };

    const removeAttachment = (index: number) => {
        setAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const handleComposeEmail = async () => {
        const isBulkSend = composeRecipient === 'all';
        const isCustomEmail = composeRecipient === 'custom';

        let emailTarget = '';
        let recipientName = '';

        if (isBulkSend) {
          emailTarget = users.map(u => u.email).join(', ');
          recipientName = 'All Users';
        } else if (isCustomEmail) {
            if (!customEmail.trim()) {
                toast({ title: 'Missing fields', description: 'Enter custom address.', variant: 'destructive' });
                return;
            }
            emailTarget = customEmail;
            recipientName = customEmail;
        } else {
            const recipientUser = users.find(u => u.id === composeRecipient);
            if (recipientUser) {
              emailTarget = recipientUser.email;
              recipientName = recipientUser.full_name;
            }
        }
        
        if (!emailTarget || !composeSubject.trim() || !composeBody.trim()) {
            toast({ title: 'Missing fields', description: 'Complete all message details.', variant: 'destructive' });
            return;
        }

        setIsComposing(true);
        
        try {
            const formData = new FormData();
            formData.append('to', emailTarget);
            formData.append('subject', composeSubject);
            formData.append('body', composeBody);
            formData.append('recipientName', recipientName);
            
            attachments.forEach(file => {
                formData.append('attachments', file);
            });

            const response = await fetch('/api/send-email', {
                method: 'POST',
                body: formData,
            });

            const data = await response.json();
            if (!response.ok) throw new Error(data.message || 'Failed to dispatch.');

            if (data.simulated) {
                toast({ 
                    title: 'Simulation Active', 
                    description: 'Email logged but NOT sent. Please configure SMTP in Settings.',
                });
            } else {
                toast({ title: 'Email Sent!', description: `Delivered to ${recipientName}.` });
            }
            
            setIsComposeOpen(false);
            setComposeRecipient('');
            setCustomEmail('');
            setComposeSubject('');
            setComposeBody('');
            setAttachments([]);
            setComposerMode('edit');
            fetchData(); // Refresh history
        } catch (error: any) {
             toast({ title: 'Dispatch Error', description: error.message, variant: 'destructive' });
        } finally {
            setIsComposing(false);
        }
    }

    const handleDeleteEmail = async (emailId: string) => {
        setIsDeleting(emailId);
        try {
            const { error } = await supabase.from('sent_emails').delete().eq('id', emailId);
            if (error) throw error;
            toast({ title: 'Record Removed' });
            fetchData();
        } catch (error: any) {
            toast({ title: 'Deletion Failed', description: error.message, variant: 'destructive' });
        } finally {
            setIsDeleting(null);
        }
    }

  const simulatedComplianceFooter = `
--------------------------------------------------
FromStore2Door Global Logistics
Portmore, St. Catherine, Jamaica
info@fromstore2door.com | (876) 506-9727

This email is intended for recipient. 
You are receiving this because you have an active account or inquiry with FromStore2Door.

To unsubscribe or manage your communication preferences, please sign in to your dashboard at: 
${typeof window !== 'undefined' ? window.location.origin : ''}/account/profile
`;

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 h-full max-w-6xl mx-auto pb-20">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-black italic uppercase tracking-tighter text-primary">Communications Hub</h1>
          <p className="text-muted-foreground font-medium uppercase tracking-widest text-[10px] mt-1">Official Supabase-powered correspondence center.</p>
        </div>
        <div className="flex items-center gap-2">
           <Dialog open={isComposeOpen} onOpenChange={(o) => { setIsComposeOpen(o); if(!o) setComposerMode('edit'); }}>
            <DialogTrigger asChild>
                <Button className="font-black uppercase italic tracking-tight shadow-lg">
                    <PlusCircle className="mr-2 h-4 w-4" /> Compose Message
                </Button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden border-4 rounded-3xl">
                <DialogHeader className="p-8 pb-4 bg-muted/10 border-b shrink-0">
                    <div className="flex items-center justify-between">
                        <div>
                            <DialogTitle className="text-2xl font-black italic uppercase tracking-tighter">New Official Correspondence</DialogTitle>
                            <DialogDescription className="font-bold text-[10px] uppercase tracking-widest">Dispatch automated or custom logistics updates</DialogDescription>
                        </div>
                        <div className="flex gap-2">
                            <Button 
                                variant={composerMode === 'edit' ? 'secondary' : 'ghost'} 
                                size="sm" 
                                onClick={() => setComposerMode('edit')}
                                className="font-black uppercase text-[10px] h-8"
                            >
                                <PlusCircle className="mr-2 h-3.5 w-3.5" /> Edit Mode
                            </Button>
                            <Button 
                                variant={composerMode === 'preview' ? 'secondary' : 'ghost'} 
                                size="sm" 
                                onClick={() => setComposerMode('preview')}
                                className="font-black uppercase text-[10px] h-8"
                            >
                                <Layout className="mr-2 h-3.5 w-3.5" /> Preview Message
                            </Button>
                        </div>
                    </div>
                </DialogHeader>
                
                <ScrollArea className="flex-1 overflow-y-auto px-8 py-6">
                    {composerMode === 'edit' ? (
                        <div className="space-y-4">
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase opacity-60">Recipient Selection</Label>
                                <Select value={composeRecipient} onValueChange={setComposeRecipient}>
                                    <SelectTrigger className="h-12 border-2">
                                        <SelectValue placeholder={"Select a customer or group"} />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all" className="font-bold uppercase text-xs">All Clients ({users.length})</SelectItem>
                                        <SelectItem value="custom" className="font-bold uppercase text-xs">Manual Entry</SelectItem>
                                        {users.map(user => (
                                            <SelectItem key={user.id} value={user.id} className="font-medium">{user.full_name} ({user.email})</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            {composeRecipient === 'custom' && (
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase opacity-60">Manual Email</Label>
                                <Input type="email" value={customEmail} onChange={e => setCustomEmail(e.target.value)} placeholder="target@example.com" className="h-12 border-2" />
                            </div>
                            )}
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase opacity-60">Subject Header</Label>
                                <Input value={composeSubject} onChange={e => setComposeSubject(e.target.value)} placeholder="e.g. Package Status Update" className="h-12 border-2 font-bold" />
                            </div>
                            <div className="space-y-2">
                                <Label className="text-[10px] font-bold uppercase opacity-60">Message Content</Label>
                                <Textarea value={composeBody} onChange={e => setComposeBody(e.target.value)} placeholder="Type your message here..." className="min-h-[250px] border-2 font-sans" />
                            </div>

                            <div className="space-y-3">
                                <Label className="text-[10px] font-bold uppercase opacity-60">Attachments (Max 1 GB Total)</Label>
                                <div className="flex items-center gap-4">
                                    <Button variant="outline" className="border-2 border-dashed h-12 w-full font-bold uppercase text-[10px]" asChild>
                                        <label className="cursor-pointer">
                                            <Paperclip className="mr-2 h-4 w-4" />
                                            {attachments.length > 0 ? `Add More Files (${attachments.length})` : 'Attach Documents'}
                                            <input type="file" multiple className="hidden" onChange={handleFileChange} />
                                        </label>
                                    </Button>
                                </div>
                                {attachments.length > 0 && (
                                    <div className="bg-muted/30 rounded-xl p-3 space-y-2 border">
                                        {attachments.map((file, i) => (
                                            <div key={i} className="flex items-center justify-between bg-background p-2 rounded-lg border text-[10px] font-bold">
                                                <div className="flex items-center gap-2 overflow-hidden">
                                                    <FileText className="h-3.5 w-3.5 text-primary shrink-0" />
                                                    <span className="truncate">{file.name}</span>
                                                    <span className="opacity-40 shrink-0">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                                                </div>
                                                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removeAttachment(i)}>
                                                    <X className="h-3 w-3" />
                                                </Button>
                                            </div>
                                        ))}
                                        <div className="pt-2 border-t flex justify-between items-center px-1">
                                            <span className="text-[9px] font-black uppercase opacity-60">Total Payload</span>
                                            <span className={cn("text-[9px] font-black", totalAttachmentSize > MAX_ATTACHMENT_SIZE * 0.9 ? "text-red-500" : "text-primary")}>
                                                {(totalAttachmentSize / 1024 / 1024).toFixed(2)} MB / 1024 MB
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-6 pb-10">
                            <Card className="bg-primary/5 border-dashed border-2 p-6 rounded-2xl">
                                <div className="space-y-3">
                                    <div className="flex justify-between items-start border-b pb-4 border-primary/10">
                                        <div className="space-y-1">
                                            <p className="text-[9px] font-black uppercase opacity-40">Recipient</p>
                                            <p className="font-bold text-sm uppercase">
                                                {composeRecipient === 'all' ? 'Universal Dispatch (All Clients)' : (composeRecipient === 'custom' ? customEmail : (users.find(u => u.id === composeRecipient)?.full_name || 'Not selected'))}
                                            </p>
                                        </div>
                                        <div className="text-right space-y-1">
                                            <p className="text-[9px] font-black uppercase opacity-40">Method</p>
                                            <Badge variant="outline" className="font-black italic uppercase text-[9px] border-2">SMTP Relay</Badge>
                                        </div>
                                    </div>
                                    <div className="pt-2">
                                        <p className="text-[9px] font-black uppercase opacity-40 mb-1">Subject Header</p>
                                        <p className="font-black italic text-lg tracking-tight text-primary uppercase">{composeSubject || '(No Subject)'}</p>
                                    </div>
                                </div>
                            </Card>

                            <div className="space-y-2">
                                <Label className="text-[10px] font-black uppercase opacity-60 ml-2">Rendered Message Pane</Label>
                                <div className="bg-white dark:bg-zinc-950 p-8 border-2 rounded-2xl shadow-inner min-h-[400px] font-sans">
                                    <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90 mb-10">
                                        {composeBody || '(Empty Body Content)'}
                                    </div>
                                    <div className="whitespace-pre-wrap text-[10px] font-mono opacity-40 border-t pt-6 border-dashed">
                                        {simulatedComplianceFooter}
                                    </div>
                                </div>
                            </div>

                            {attachments.length > 0 && (
                                <div className="space-y-2">
                                    <Label className="text-[10px] font-black uppercase opacity-60 ml-2">Enclosed Files</Label>
                                    <div className="flex flex-wrap gap-2">
                                        {attachments.map((file, i) => (
                                            <Badge key={i} variant="secondary" className="h-8 gap-2 font-bold px-3">
                                                <FileText className="h-3.5 w-3.5 opacity-60" /> {file.name}
                                            </Badge>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </ScrollArea>

                <DialogFooter className="p-8 bg-muted/10 border-t gap-2 shrink-0">
                    <DialogClose asChild><Button variant="outline" className="font-bold h-14 uppercase px-8">Cancel</Button></DialogClose>
                    <Button onClick={handleComposeEmail} disabled={isComposing || !composeSubject || !composeBody} className="flex-1 h-14 text-lg font-black uppercase italic shadow-xl">
                        {isComposing ? <Loader2 className="mr-2 h-6 w-6 animate-spin" /> : <Send className="mr-2 h-6 w-6" />}
                        Authorize Dispatch
                    </Button>
                </DialogFooter>
            </DialogContent>
           </Dialog>
          <Button variant="outline" asChild className="font-bold border-2">
            <Link href="/admin"><ArrowLeft className="mr-2 h-4 w-4" /> Dashboard</Link>
          </Button>
        </div>
      </div>
      
        <Card className="shadow-2xl border-none overflow-hidden rounded-2xl">
            <CardHeader className="bg-muted/10 border-b">
                <CardTitle className="text-sm font-black uppercase tracking-[0.2em] flex items-center gap-2">
                    <History className="h-5 w-5 text-primary" /> Outbound Dispatch History
                </CardTitle>
                <CardDescription className="text-[10px] font-bold uppercase tracking-widest">Master audit trail of all correspondence.</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
                <Table>
                    <TableHeader className="bg-muted/30">
                        <TableRow>
                            <TableHead className="pl-6 text-[10px] font-black uppercase">Recipient</TableHead>
                            <TableHead className="text-[10px] font-black uppercase">Subject</TableHead>
                            <TableHead className="text-[10px] font-black uppercase">System Status</TableHead>
                            <TableHead className="text-right pr-6 text-[10px] font-black uppercase">Action</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {sentEmails.length > 0 ? (
                            sentEmails.map(email => (
                                <TableRow key={email.id} className="hover:bg-primary/5 transition-colors h-20">
                                    <TableCell className="pl-6">
                                        <p className="font-black text-sm uppercase">{email.recipient_name}</p>
                                        <p className="text-[10px] font-mono opacity-60 uppercase">
                                            {email.recipient_name === 'All Users' ? 'Universal Dispatch' : email.recipient_email}
                                        </p>
                                    </TableCell>
                                    <TableCell>
                                        <p className="font-bold text-xs uppercase italic line-clamp-1">{email.subject}</p>
                                        <p className="text-[9px] font-bold opacity-40">{new Date(email.sent_at).toLocaleString()}</p>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant={email.status === 'sent' ? 'default' : 'secondary'} className="uppercase text-[9px] font-black italic border-2">
                                            {email.status}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right pr-6">
                                        <div className="flex justify-end gap-2">
                                            <Button variant="outline" size="sm" onClick={() => setViewingEmail(email)} className="h-9 font-black border-2 uppercase tracking-tighter text-[10px]">
                                                Preview
                                            </Button>
                                            <AlertDialog>
                                                <AlertDialogTrigger asChild>
                                                    <Button variant="ghost" size="sm" className="h-9 text-destructive hover:bg-destructive/5 px-2">
                                                        {isDeleting === email.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                                                    </Button>
                                                </AlertDialogTrigger>
                                                <AlertDialogContent>
                                                    <AlertDialogHeader>
                                                        <AlertDialogTitle className="font-black uppercase italic">Purge Dispatch Record?</AlertDialogTitle>
                                                        <AlertDialogDescription className="text-[10px] font-bold uppercase">This action is irreversible.</AlertDialogDescription>
                                                    </AlertDialogHeader>
                                                    <AlertDialogFooter>
                                                        <AlertDialogCancel className="font-bold uppercase h-12">Cancel</AlertDialogCancel>
                                                        <AlertDialogAction onClick={() => handleDeleteEmail(email.id)} className="bg-destructive text-destructive-foreground font-black uppercase h-12">Confirm Delete</AlertDialogAction>
                                                    </AlertDialogFooter>
                                                </AlertDialogContent>
                                            </AlertDialog>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                             <TableRow><TableCell colSpan={4} className="h-48 text-center text-muted-foreground italic opacity-30">No dispatch records found.</TableCell></TableRow>
                        )}
                    </TableBody>
                </Table>
            </CardContent>
        </Card>

        {/* Message Preview Dialog (History) */}
        <Dialog open={!!viewingEmail} onOpenChange={(open) => !open && setViewingEmail(null)}>
            <DialogContent className="sm:max-w-4xl h-[85vh] flex flex-col p-0 overflow-hidden border-4 rounded-3xl">
                <DialogHeader className="p-8 pb-4 bg-muted/10 border-b shrink-0">
                    <DialogTitle className="text-3xl font-black italic uppercase tracking-tighter flex items-center gap-3">
                        <Mail className="h-8 w-8 text-primary" /> Correspondence Audit
                    </DialogTitle>
                </DialogHeader>
                <ScrollArea className="flex-1 overflow-y-auto bg-muted/5 px-8 py-8">
                    <div className="space-y-8 max-w-3xl mx-auto">
                        {/* Email Header */}
                        <div className="space-y-4 border-b-2 border-dashed pb-6">
                            <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                                <div className="space-y-1">
                                    <p className="text-[10px] font-black uppercase opacity-40">Recipient</p>
                                    <p className="text-base font-black uppercase text-primary">{viewingEmail?.recipient_name}</p>
                                    <p className="text-xs font-mono opacity-60 uppercase">
                                        {viewingEmail?.recipient_name === 'All Users' ? 'Universal Dispatch' : viewingEmail?.recipient_email}
                                    </p>
                                </div>
                                <div className="sm:text-right space-y-1">
                                    <p className="text-[10px] font-black uppercase opacity-40">Sent Timestamp</p>
                                    <p className="text-xs font-bold uppercase">{viewingEmail?.sent_at ? new Date(viewingEmail.sent_at).toLocaleString() : 'N/A'}</p>
                                    <Badge variant="outline" className="mt-1 font-black italic uppercase text-[8px] border-2">{viewingEmail?.status}</Badge>
                                </div>
                            </div>
                            <div>
                                <p className="text-[10px] font-black uppercase opacity-40 mb-1">Subject</p>
                                <p className="text-xl font-black italic text-primary uppercase tracking-tight">{viewingEmail?.subject}</p>
                            </div>
                        </div>

                        {/* Email Body */}
                        <div className="space-y-4">
                             <p className="text-[10px] font-black uppercase opacity-40 ml-2 flex items-center gap-2">
                                <ChevronRight className="h-3 w-3" /> Message Payload
                            </p>
                            <Card className="bg-white dark:bg-zinc-950 p-8 border-2 shadow-xl rounded-2xl font-sans min-h-[400px]">
                                <div className="whitespace-pre-wrap text-sm leading-relaxed text-foreground/90">
                                    {viewingEmail?.body_content}
                                </div>
                            </Card>
                        </div>
                    </div>
                </ScrollArea>
                <DialogFooter className="p-6 bg-muted/10 border-t shrink-0">
                    <DialogClose asChild><Button variant="outline" className="w-full h-12 font-black uppercase italic border-2 rounded-xl">Close Audit View</Button></DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    </div>
  );
}
