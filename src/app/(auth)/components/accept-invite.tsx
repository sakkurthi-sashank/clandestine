"use client";

import { useQueryClient } from "@tanstack/react-query";
import { MailCheckIcon, MailIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { FieldError } from "@/components/ui/field";
import { GoogleIcon } from "@/components/ui/icons/google";
import { Spinner } from "@/components/ui/spinner";
import { WorkspaceAvatar } from "@/components/workspace-avatar";
import { env } from "@/env";
import { authClient } from "@/lib/auth-client";
import { getErrorMessage } from "@/lib/errors";
import { roleWithArticle } from "@/lib/workspace";
import { api } from "@/trpc/react";

const UNAVAILABLE = {
  accepted: {
    title: "Invitation already used",
    description: "This invitation has already been accepted.",
  },
  rejected: {
    title: "Invitation declined",
    description: "This invitation was declined. Ask for a new one to join.",
  },
  canceled: {
    title: "Invitation revoked",
    description: "This invitation was revoked. Ask for a new one to join.",
  },
  expired: {
    title: "Invitation expired",
    description: "This invitation has expired. Ask for a new one to join.",
  },
  missing: {
    title: "Invitation not found",
    description:
      "This link isn't valid. Check the link in your email, or ask for a new invite.",
  },
};

const sideIconButton =
  "relative w-full px-12 text-center has-data-[icon=inline-start]:px-12 [&_[data-icon=inline-start]]:absolute [&_[data-icon=inline-start]]:left-4";

function Heading({
  title,
  description,
}: {
  title: string;
  description: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm leading-6">{description}</p>
    </div>
  );
}

export function AcceptInvite({ invitationId }: { invitationId: string }) {
  const session = authClient.useSession();
  const invitation = api.invitation.get.useQuery({ id: invitationId });
  const [declined, setDeclined] = useState(false);
  const [linkSent, setLinkSent] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const callbackURL = `${env.NEXT_PUBLIC_BASE_URL}/invite/${invitationId}`;
  const queryClient = useQueryClient();
  const router = useRouter();

  const accept = api.invitation.accept.useMutation({
    onSuccess: () => {
      queryClient.removeQueries({ type: "inactive" });
      router.push("/");
      toast.success(`You joined ${invitation.data?.workspace.name}`);
    },
    onError: (error) =>
      setError(getErrorMessage(error, "Couldn't accept the invitation.")),
  });

  const decline = api.invitation.decline.useMutation({
    onSuccess: () => setDeclined(true),
    onError: (error) =>
      setError(getErrorMessage(error, "Couldn't decline the invitation.")),
  });

  if (invitation.isPending || session.isPending) {
    return (
      <div className="flex justify-center py-10">
        <Spinner className="size-6" />
      </div>
    );
  }

  const data = invitation.data;
  const signedInAs = session.data?.user.email;
  const isDashboardReachable = Boolean(session.data);

  const status = data?.status;

  if (status !== "pending" || !data || declined) {
    const copy = declined
      ? {
          title: "Invitation declined",
          description: "You won't be added to this workspace.",
        }
      : UNAVAILABLE[status && status !== "pending" ? status : "missing"];

    return (
      <div className="flex flex-col gap-6">
        <Heading title={copy.title} description={copy.description} />
        <Button asChild variant="outline" className="w-full">
          <Link href={isDashboardReachable ? "/" : "/signin"}>
            {isDashboardReachable ? "Go to dashboard" : "Sign in"}
          </Link>
        </Button>
      </div>
    );
  }

  const header = (
    <div className="flex flex-col gap-5">
      <WorkspaceAvatar
        id={data.workspace.id}
        name={data.workspace.name}
        className="size-12 rounded-xl text-lg"
      />
      <Heading
        title={`Join ${data.workspace.name}`}
        description={
          <>
            {data.inviterName} invited you to join as{" "}
            {roleWithArticle(data.role).toLowerCase()}.
          </>
        }
      />
    </div>
  );

  const sendMagicLink = async () => {
    setSendingLink(true);
    setError(null);
    const response = await authClient.signIn.magicLink({
      email: data.email,
      name: data.email.split("@")[0] ?? data.email,
      callbackURL,
      errorCallbackURL: `${env.NEXT_PUBLIC_BASE_URL}/auth/error`,
    });
    setSendingLink(false);

    if (response.error) {
      setError(
        response.error.message ??
          "We couldn't send the link. Please try again.",
      );
      return;
    }
    setLinkSent(true);
  };

  if (!session.data) {
    if (linkSent) {
      return (
        <div className="flex flex-col gap-6">
          <span className="bg-primary/10 text-primary flex size-12 items-center justify-center rounded-xl">
            <MailCheckIcon className="size-6" />
          </span>
          <Heading
            title="Check your inbox"
            description={
              <>
                We sent a sign-in link to{" "}
                <span className="text-foreground font-medium">
                  {data.email}
                </span>
                . Open it on this device to join {data.workspace.name}.
              </>
            }
          />
          <Button
            variant="outline"
            className="w-full"
            loading={sendingLink}
            onClick={sendMagicLink}
          >
            Send the link again
          </Button>
          {error && <FieldError className="text-center">{error}</FieldError>}
        </div>
      );
    }

    return (
      <div className="flex flex-col gap-6">
        {header}
        <div className="flex flex-col gap-3">
          <Button
            className={sideIconButton}
            loading={sendingLink}
            onClick={sendMagicLink}
          >
            {!sendingLink && <MailIcon data-icon="inline-start" />}
            Continue with email
          </Button>
          <Button
            variant="outline"
            className={sideIconButton}
            disabled={sendingLink}
            onClick={() =>
              authClient.signIn.social({ provider: "google", callbackURL })
            }
          >
            <GoogleIcon data-icon="inline-start" />
            Continue with Google
          </Button>
          {error && <FieldError className="text-center">{error}</FieldError>}
        </div>
        <p className="text-muted-foreground text-center text-sm">
          This invite is for{" "}
          <span className="text-foreground font-medium">{data.email}</span>.
          We&apos;ll email you a secure sign-in link. No password needed.
        </p>
      </div>
    );
  }

  if (signedInAs?.toLowerCase() !== data.email.toLowerCase()) {
    return (
      <div className="flex flex-col gap-6">
        {header}
        <p className="bg-muted/60 rounded-lg px-4 py-3 text-sm leading-6">
          This invite is for <span className="font-medium">{data.email}</span>,
          but you&apos;re signed in as{" "}
          <span className="font-medium">{signedInAs}</span>.
        </p>
        <div className="flex flex-col gap-3">
          <Button
            className="w-full"
            onClick={async () => {
              await authClient.signOut();
              await session.refetch();
            }}
          >
            Switch account
          </Button>
          <Button asChild variant="ghost" className="w-full">
            <Link href="/">Go to dashboard</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {header}
      <div className="flex flex-col gap-3">
        <Button
          className="w-full"
          loading={accept.isPending}
          disabled={decline.isPending}
          onClick={() => accept.mutate({ id: data.id })}
        >
          Join {data.workspace.name}
        </Button>
        <Button
          variant="ghost"
          className="w-full"
          loading={decline.isPending}
          disabled={accept.isPending}
          onClick={() => decline.mutate({ id: data.id })}
        >
          Decline
        </Button>
        {error && <FieldError className="text-center">{error}</FieldError>}
      </div>
      <p className="text-muted-foreground text-center text-sm">
        Signed in as {signedInAs}
      </p>
    </div>
  );
}
