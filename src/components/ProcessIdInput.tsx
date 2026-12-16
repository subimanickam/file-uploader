import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Search, Loader2, LogIn } from 'lucide-react';
import { InstallerOption, ProcessOption } from '@/types/upload';

interface Props {
  onLogin: (payload: {
    email: string;
    password: string;
    clientCode?: string;
  }) => Promise<void>;
  onSubmit: (payload: { processId: string; installerId: string; installerName: string }) => void;
  installerOptions: InstallerOption[];
  processOptions: ProcessOption[];
  signedInUsers: string[];
  activeEmail: string;
  onSwitchUser: (email: string) => void;
  loading: boolean;
}

export function ProcessIdInput({
  onLogin,
  onSubmit,
  installerOptions,
  processOptions,
  signedInUsers,
  activeEmail,
  onSwitchUser,
  loading,
}: Props) {
  const [processId, setProcessId] = useState('');
  const [installerId, setInstallerId] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [clientCode, setClientCode] = useState('');

  useEffect(() => {
    setInstallerId('');
    setProcessId('');
  }, [activeEmail]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalizedEmail = email.trim();
    const normalizedPassword = password.trim();
    const normalizedClientCode = clientCode.trim();
    if (normalizedEmail && normalizedPassword) {
      await onLogin({
        email: normalizedEmail,
        password: normalizedPassword,
        clientCode: normalizedClientCode || undefined,
      });
    }
  };

  const handleFetchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (processId && installerId) {
      const selectedInstaller =
        installerOptions.find((installer) => installer.id === installerId)?.name ?? installerId;
      onSubmit({ processId, installerId, installerName: selectedInstaller });
    }
  };

  const filteredProcessOptions = processOptions.filter(
    (process) =>
      !installerId ||
      !process.installerId ||
      process.installerId === installerId
  );

  const signedIn = signedInUsers.length > 0;

  return (
    <div className="space-y-4">
      {signedIn && (
        <Select value={activeEmail} onValueChange={onSwitchUser}>
          <SelectTrigger className="h-12">
            <SelectValue placeholder="Signed-in user..." />
          </SelectTrigger>
          <SelectContent>
            {signedInUsers.map((signedInEmail) => (
              <SelectItem key={signedInEmail} value={signedInEmail}>
                {signedInEmail}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      <form onSubmit={handleLoginSubmit} className="grid gap-3 md:grid-cols-2">
        <Input
          placeholder="Client Code..."
          value={clientCode}
          onChange={(e) => setClientCode(e.target.value)}
          className="h-12 text-base bg-card border-border focus-visible:ring-primary md:col-span-2"
        />
        <Input
          type="text"
          autoComplete="username"
          placeholder="Email or username..."
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-12 text-base bg-card border-border focus-visible:ring-primary"
        />
        <Input
          type="password"
          placeholder="Password..."
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="h-12 text-base bg-card border-border focus-visible:ring-primary"
        />
        <Button type="submit" disabled={!email.trim() || !password.trim() || loading} className="h-12 px-6">
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <LogIn className="h-4 w-4" />}
          <span className="ml-2">
            {signedInUsers.some((signedInEmail) => signedInEmail === email.trim())
              ? 'Re-sign in'
              : signedIn
                ? 'Add user'
                : 'Sign in'}
          </span>
        </Button>
      </form>

      {signedIn && (
        <form onSubmit={handleFetchSubmit} className="grid gap-3 md:grid-cols-2">
          <Select
            value={installerId}
            onValueChange={(value) => {
              setInstallerId(value);
              setProcessId('');
            }}
          >
            <SelectTrigger className="h-12">
              <SelectValue placeholder="Select installer..." />
            </SelectTrigger>
            <SelectContent>
              {installerOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={processId} onValueChange={setProcessId}>
            <SelectTrigger className="h-12">
              <SelectValue placeholder="Select process..." />
            </SelectTrigger>
            <SelectContent>
              {filteredProcessOptions.map((option) => (
                <SelectItem key={option.id} value={option.id}>
                  {option.code} - {option.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="submit"
            disabled={!installerId || !processId || loading}
            className="h-12 px-6 md:col-span-2"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            <span className="ml-2">Load Process Doc Types</span>
          </Button>
        </form>
      )}
    </div>
  );
}
