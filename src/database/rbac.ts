import { prisma } from "./client";
import type { Static } from "@sinclair/typebox";
import { Action as ActionSchema } from "@gen/prismabox/Action";
import { Resource as ResourceSchema } from "@gen/prismabox/Resource";

export const ROLE_DEFINITIONS = {
  "primary-owner": {
    name: "Primary Owner",
    description:
      "Single owner with ultimate control, including transfer or deletion of the workspace.",
    slug: "primary-owner",
  },
  "workspace-owner": {
    name: "Workspace Owner",
    description:
      "Has nearly the same permissions as the Primary Owner, except cannot delete or transfer ownership.",
    slug: "workspace-owner",
  },
  "workspace-admin": {
    name: "Workspace Admin",
    description:
      "Helps manage members and administrative tasks; cannot access billing or manage billing details.",
    slug: "workspace-admin",
  },
  member: {
    name: "Member",
    description: "Full member with standard workspace access.",
    slug: "member",
  },
  "invited-member": {
    name: "Invited Member",
    description:
      "Invited but not yet joined; can be mentioned and receive email notifications until account is created.",
    slug: "invited-member",
  },
} as const;

export type RoleSlug = keyof typeof ROLE_DEFINITIONS;

export const ROLE_SLUGS = Object.keys(ROLE_DEFINITIONS) as RoleSlug[];

// --- Permissions -----------------------------------------------------------

export type Resource = Static<typeof ResourceSchema>;
export type Action = Static<typeof ActionSchema>;

export const PERMISSION_MATRIX: Readonly<Record<Resource, readonly Action[]>> =
  {
    WORKSPACE: ["READ", "UPDATE", "INVITE", "REMOVE", "ASSIGN"],
    MEMBER: ["READ", "INVITE", "REMOVE", "ASSIGN"],
    ROLE: ["READ", "CREATE", "UPDATE", "DELETE", "ASSIGN"],
    PERMISSION: ["READ", "ASSIGN"],
  } as const;

export type PermissionSlug = `${Lowercase<Resource>}.${Lowercase<Action>}`;

type PermissionDefinition = {
  resource: Resource;
  action: Action;
  label: string;
  description?: string;
};

const title = (s: string) => s[0] + s.slice(1).toLowerCase();
const describe = (r: Resource, a: Action) =>
  `${title(r)} ${title(a)} permission`;

const PERMISSIONS_ARRAY = (
  Object.entries(PERMISSION_MATRIX) as [Resource, readonly Action[]][]
).flatMap(([resource, actions]) =>
  actions.map((action) => {
    const slug =
      `${resource.toLowerCase()}.${action.toLowerCase()}` as PermissionSlug;
    return {
      slug,
      resource,
      action,
      label: `${title(resource)}: ${title(action)}`,
      description: describe(resource, action),
    };
  })
) as ReadonlyArray<{
  slug: PermissionSlug;
  resource: Resource;
  action: Action;
  label: string;
  description?: string;
}>;

export const PERMISSION_DEFINITIONS: Readonly<
  Record<PermissionSlug, PermissionDefinition>
> = Object.fromEntries(
  PERMISSIONS_ARRAY.map((p) => [
    p.slug,
    {
      resource: p.resource,
      action: p.action,
      label: p.label,
      description: p.description,
    },
  ])
) as Readonly<Record<PermissionSlug, PermissionDefinition>>;

export const PERMISSION_SLUGS = Object.keys(
  PERMISSION_DEFINITIONS
) as PermissionSlug[];

export async function initializeDefaultPermissions() {
  for (const permission of PERMISSIONS_ARRAY) {
    await prisma.permission.upsert({
      where: {
        resource_action: {
          resource: permission.resource,
          action: permission.action,
        },
      },
      update: { description: permission.description ?? null },
      create: {
        resource: permission.resource,
        action: permission.action,
        description: permission.description ?? null,
      },
    });
  }
}

export async function initializeDefaultRBAC() {
  await initializeDefaultRoles();
  await initializeDefaultPermissions();
  await initializeDefaultRolePermissions();
}

// --- Role ↔ Permission grants ---------------------------------------------

const P = (resource: Resource, action: Action) =>
  `${resource.toLowerCase()}.${action.toLowerCase()}` as PermissionSlug;

export const ROLE_PERMISSION_GRANTS: Readonly<
  Record<RoleSlug, readonly PermissionSlug[]>
> = {
  "primary-owner": PERMISSION_SLUGS,
  "workspace-owner": PERMISSION_SLUGS,
  "workspace-admin": PERMISSION_SLUGS.filter(
    (slug) => !["role.assign", "permission.assign"].includes(slug)
  ),
  member: [
    P("WORKSPACE", "READ"),
    P("MEMBER", "READ"),
  ],
  "invited-member": [P("WORKSPACE", "READ")],
} as const;

export async function initializeDefaultRolePermissions() {
  await initializeDefaultRoles();
  await initializeDefaultPermissions();

  const roles = await prisma.role.findMany({
    where: { slug: { in: ROLE_SLUGS } },
    select: { id: true, slug: true },
  });
  const roleIdBySlug = new Map(roles.map((r) => [r.slug as RoleSlug, r.id]));

  for (const [slug, grants] of Object.entries(ROLE_PERMISSION_GRANTS) as [
    RoleSlug,
    readonly PermissionSlug[],
  ][]) {
    const roleId = roleIdBySlug.get(slug);
    if (!roleId) continue;

    for (const permSlug of grants) {
      const def = PERMISSION_DEFINITIONS[permSlug];
      if (!def) continue;

      const permission = await prisma.permission.findUnique({
        where: {
          resource_action: { resource: def.resource, action: def.action },
        },
        select: { id: true },
      });
      if (!permission) continue;

      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId,
            permissionId: permission.id,
          },
        },
        update: {},
        create: {
          role: { connect: { id: roleId } },
          permission: { connect: { id: permission.id } },
          effect: "ALLOW",
        },
      });
    }
  }
}

export async function initializeDefaultRoles() {
  for (const [slug, def] of Object.entries(ROLE_DEFINITIONS)) {
    await prisma.role.upsert({
      where: { slug },
      update: { name: def.name, description: def.description ?? null },
      create: { slug, name: def.name, description: def.description ?? null },
    });
  }
}
