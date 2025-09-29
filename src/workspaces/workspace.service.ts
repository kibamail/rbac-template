import slugify from "slugify";
import { Action, Resource } from "@gen/prisma";
import { WorkspaceModel } from "./workspace.model";
import { prisma } from "@/database/client";
import { status } from "elysia";
import { ROLE_DEFINITIONS } from "@/database/rbac";
import { removeUndefined } from "@/utils/object";

export abstract class WorkspaceService {
  static async create(
    { name, description, settings }: WorkspaceModel.CreateWorkspaceRequest,
    { user }: WorkspaceModel.AuthenticatedUser
  ): Promise<WorkspaceModel.CreateWorkspaceResponse> {
    const baseSlug = slugify(name, { lower: true, strict: true, trim: true });
    const slug = await this.ensureUniqueSlug(baseSlug);

    const primaryOwnerRole = await prisma.role.findUniqueOrThrow({
      where: { slug: ROLE_DEFINITIONS["primary-owner"].slug },
      select: { id: true },
    });

    const workspace = await prisma.workspace.create({
      data: {
        name,
        slug,
        description,
        createdById: user.id,
        members: {
          create: {
            userId: user.id,
            joinedAt: new Date(),
            roles: {
              create: {
                roleId: primaryOwnerRole.id,
                assignedById: user.id,
              },
            },
          },
        },
        settings: {
          create: settings || {},
        },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return {
      workspace: {
        id: workspace.id,
        name: workspace.name,
        slug: workspace.slug,
        description: workspace.description,
        createdAt: workspace.createdAt.toISOString(),
        updatedAt: workspace.updatedAt.toISOString(),
      },
    };
  }

  static async update(
    {
      name,
      slug,
      settings,
      description,
    }: WorkspaceModel.UpdateWorkspaceRequest,
    { authorize }: WorkspaceModel.AuthenticatedUser,
    { workspace }: WorkspaceModel.WorkspaceContext
  ): Promise<WorkspaceModel.UpdateWorkspaceResponse> {
    authorize(Resource.WORKSPACE, Action.UPDATE, workspace.id);

    const payload = removeUndefined({ name, description, slug, settings });

    if (payload.slug && (await this.slugExists(payload.slug, workspace.id))) {
      throw status(422, WorkspaceModel.WorkspaceSlugTakenResponse);
    }

    const updatedWorkspace = await prisma.workspace.update({
      where: { id: workspace.id },
      data: {
        name: payload.name,
        slug: payload.slug,
        description: payload.description,
        ...(payload.settings
          ? {
              settings: {
                update: payload.settings,
              },
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        createdAt: true,
        updatedAt: true,
      },
    });

    return {
      workspace: {
        id: updatedWorkspace.id,
        name: updatedWorkspace.name,
        slug: updatedWorkspace.slug,
        description: updatedWorkspace.description,
        createdAt: updatedWorkspace.createdAt.toISOString(),
        updatedAt: updatedWorkspace.updatedAt.toISOString(),
      },
    };
  }

  private static async ensureUniqueSlug(
    baseSlug: string,
    excludeWorkspaceId?: string
  ): Promise<string> {
    let slug = baseSlug;
    let counter = 1;

    while (await this.slugExists(slug, excludeWorkspaceId)) {
      slug = `${baseSlug}-${counter}`;
      counter++;
    }

    return slug;
  }

  private static async slugExists(
    slug: string,
    excludeWorkspaceId?: string
  ): Promise<boolean> {
    const existing = await prisma.workspace.findFirst({
      where: {
        AND: [
          { slug },
          ...(excludeWorkspaceId ? [{ id: { not: excludeWorkspaceId } }] : []),
        ],
      },
      select: { id: true },
    });

    return !!existing;
  }
}
