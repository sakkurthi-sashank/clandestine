"use client";

import { SearchIcon, UserPlusIcon } from "lucide-react";
import { useDeferredValue, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { canManageMembers } from "@/lib/workspace";
import { api } from "@/trpc/react";

import { QueryError } from "../../_components/query-error";
import { InvitationsList } from "../_components/invitations-list";
import { InviteMembersDialog } from "../_components/invite-members-dialog";
import { MembersList } from "../_components/members-list";
import { SettingsSection } from "../_components/settings-section";
import { SettingsSkeleton } from "../_components/settings-skeleton";

export default function MembersSettingsPage() {
  const workspace = api.workspace.current.useQuery();
  const { data, isPending } = workspace;
  const [inviteOpen, setInviteOpen] = useState(false);
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim().toLowerCase());

  if (isPending) return <SettingsSkeleton />;
  if (!data) {
    return workspace.error ? (
      <QueryError
        query={workspace}
        message="Couldn't load workspace settings."
      />
    ) : null;
  }

  const canInvite = canManageMembers(data.currentMember.role);
  const members = query
    ? data.members.filter(
        ({ name, email }) =>
          name.toLowerCase().includes(query) ||
          email.toLowerCase().includes(query),
      )
    : data.members;

  return (
    <>
      <SettingsSection
        title="Members"
        description={`${data.members.length} ${data.members.length === 1 ? "person" : "people"} in ${data.workspace.name}.`}
        actions={
          <>
            <InputGroup className="h-8 w-full sm:w-56">
              <InputGroupAddon>
                <SearchIcon />
              </InputGroupAddon>
              <InputGroupInput
                type="search"
                value={search}
                placeholder="Search members"
                aria-label="Search members"
                onChange={(event) => setSearch(event.target.value)}
              />
            </InputGroup>
            {canInvite && (
              <Button
                size="sm"
                className="shrink-0"
                onClick={() => setInviteOpen(true)}
              >
                <UserPlusIcon data-icon="inline-start" />
                Invite
              </Button>
            )}
          </>
        }
      >
        <MembersList data={data} members={members} />
      </SettingsSection>

      {canInvite && <InvitationsList data={data} />}

      {canInvite && (
        <InviteMembersDialog
          workspace={data.workspace}
          actorRole={data.currentMember.role}
          open={inviteOpen}
          onOpenChange={setInviteOpen}
        />
      )}
    </>
  );
}
