"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Loader2, Mail, CheckCircle } from "lucide-react";
import { useSupabase } from "@/lib/supabase/context";

export default function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const { supabase } = useSupabase();

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setError(error.message);
      } else {
        setSuccess(true);
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setLoading(true);
    setError(null);

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setError(error.message);
      }
    } catch (err) {
      setError("An unexpected error occurred");
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="min-h-screen bg-white text-black antialiased flex items-center justify-center px-4">
        <Card className="w-full max-w-sm border-black/10 shadow-none rounded-2xl">
          <CardHeader className="text-center space-y-1">
            <div className="flex items-center justify-center gap-2 mb-4">
              <div className="h-6 w-6 rounded-md border border-black/10 flex items-center justify-center">
                <span className="text-xs font-semibold">CS</span>
              </div>
              <span className="text-sm tracking-tight font-medium">
                CellSheet
              </span>
            </div>
            <div className="flex justify-center mb-4">
              <CheckCircle className="h-16 w-16 text-green-500" />
            </div>
            <CardTitle className="text-2xl font-semibold tracking-tight">
              Check your email
            </CardTitle>
            <CardDescription className="text-sm text-black/60">
              We've sent a magic link to <strong>{email}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-black/60 text-center">
              Click the link in your email to sign in to your account. The link
              will expire in 24 hours.
            </p>
            <Button
              variant="outline"
              className="w-full h-10 rounded-lg border-black/15 text-black hover:bg-black/[0.03]"
              onClick={() => {
                setSuccess(false);
                setEmail("");
              }}
            >
              Try another email
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-black antialiased flex items-center justify-center px-4">
      <Card className="w-full max-w-sm border-black/10 shadow-none rounded-2xl">
        <CardHeader className="space-y-1">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md border border-black/10 flex items-center justify-center">
              <span className="text-xs font-semibold">CS</span>
            </div>
            <span className="text-sm tracking-tight font-medium">
              CellSheet
            </span>
          </div>
          <CardTitle className="text-2xl font-semibold tracking-tight">
            Sign in
          </CardTitle>
          <CardDescription className="text-xs text-black/60">
            Enter your email to receive a magic link
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleMagicLink} className="space-y-4">
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {error}
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="email" className="text-[13px]">
                Email address
              </Label>
              <Input
                id="email"
                type="email"
                placeholder="you@example.com"
                className="h-10 rounded-lg border-black/15 focus-visible:ring-0 focus-visible:ring-offset-0"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <Button
              type="submit"
              className="w-full h-10 rounded-lg bg-black text-white hover:bg-black/90"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Sending magic link…
                </>
              ) : (
                <>
                  <Mail className="mr-2 h-4 w-4" />
                  Send magic link
                </>
              )}
            </Button>
          </form>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-black/10" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white px-2 text-black/60">
                  Or continue with
                </span>
              </div>
            </div>

            <div className="mt-6">
              <Button
                variant="outline"
                className="w-full h-10 rounded-lg border-black/15 text-black hover:bg-black/[0.03]"
                onClick={handleGoogleLogin}
                disabled={loading}
              >
                {/* Monochrome "G" */}
                <svg
                  className="mr-2 h-4 w-4"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M21.6 12.23c0-.68-.06-1.18-.18-1.7H12v3.09h5.5c-.11.86-.72 2.15-2.05 3.02l-.02.12 2.98 2.31.21.02c1.9-1.75 2.98-4.33 2.98-7.86Z"
                    fill="currentColor"
                  />
                  <path
                    d="M12 22c2.7 0 4.97-.9 6.63-2.42l-3.16-2.45c-.85.6-1.99 1.03-3.47 1.03-2.66 0-4.92-1.75-5.73-4.17l-.12.01-3.22 2.5-.04.11C4.36 19.86 7.88 22 12 22Z"
                    fill="currentColor"
                    opacity=".35"
                  />
                  <path
                    d="M6.27 13.99a6.21 6.21 0 0 1 0-3.98l-.01-.13-3.25-2.53-.11.05A10 10 0 0 0 2 12c0 1.62.39 3.15 1.07 4.5l3.2-2.51Z"
                    fill="currentColor"
                    opacity=".35"
                  />
                  <path
                    d="M12 4.75c1.88 0 3.16.81 3.89 1.49l2.84-2.77C16.96 1.88 14.7 1 12 1 7.88 1 4.36 3.14 2.93 6.48l3.33 2.57C7.08 6.62 9.34 4.75 12 4.75Z"
                    fill="currentColor"
                    opacity=".35"
                  />
                </svg>
                Continue with Google
              </Button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-black/60">
            No account needed. Just enter your email to get started.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
