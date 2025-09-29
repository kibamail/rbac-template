import { Action, Resource } from "@gen/prisma";
import { User } from "@gen/prismabox/User";
import {
  WorkspaceSettingsPlainInputCreate,
  WorkspaceSettingsPlainInputUpdate,
} from "@gen/prismabox/WorkspaceSettings";
import { Workspace } from "@gen/prismabox/Workspace";
import { t } from "elysia";

export namespace WorkspaceModel {
  export const CreateWorkspaceRequest = t.Object({
    name: t.String({ minLength: 1, maxLength: 100 }),
    description: t.Optional(t.String({ maxLength: 500 })),
    settings: t.Optional(WorkspaceSettingsPlainInputCreate),
  });

  export type CreateWorkspaceRequest = typeof CreateWorkspaceRequest.static;

  export const CreateWorkspaceResponse = t.Object({
    workspace: t.Object({
      id: t.String(),
      name: t.String(),
      slug: t.String(),
      description: t.Union([t.String(), t.Null()]),
      createdAt: t.String(),
      updatedAt: t.String(),
    }),
  });

  export type CreateWorkspaceResponse = typeof CreateWorkspaceResponse.static;

  export const UpdateWorkspaceRequest = t.Object({
    name: t.Optional(t.String({ minLength: 1, maxLength: 100 })),
    slug: t.Optional(t.String({ pattern: "^[a-z0-9]+(?:-[a-z0-9]+)*$" })),
    description: t.Optional(t.Union([t.String({ maxLength: 500 }), t.Null()])),
    settings: t.Optional(WorkspaceSettingsPlainInputUpdate),
  });

  export type UpdateWorkspaceRequest = typeof UpdateWorkspaceRequest.static;

  export const UpdateWorkspaceResponse = t.Object({
    workspace: t.Object({
      id: t.String(),
      name: t.String(),
      slug: t.String(),
      description: t.Union([t.String(), t.Null()]),
      createdAt: t.String(),
      updatedAt: t.String(),
    }),
  });

  export type UpdateWorkspaceResponse = typeof UpdateWorkspaceResponse.static;

  export const WorkspaceUpdateFailedResponse = t.Object({
    message: t.String(),
  });

  export type WorkspaceUpdateFailedResponse =
    typeof WorkspaceUpdateFailedResponse.static;

  export const WorkspaceSlugTakenResponse = t.Object({
    message: t.Literal(
      "Oops! That workspace URL is already taken. How about trying something more unique? 🚀"
    ),
  });

  export const WorkspaceNotFoundResponse = t.Object({
    message: t.Literal("Workspace not found."),
  });

  export type WorkspaceSlugTakenResponse =
    typeof WorkspaceSlugTakenResponse.static;

  export type AuthenticatedUser = {
    user: typeof User.static;
    authorize: (
      resource: Resource,
      action: Action,
      workspaceId?: string
    ) => void;
  };

  export type WorkspaceContext = {
    workspace: typeof Workspace.static;
  };
}
