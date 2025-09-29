import Elysia, { status, t } from "elysia";
import { WorkspaceService } from "./workspace.service";
import { WorkspaceModel } from "./workspace.model";
import { authJwt } from "@/auth/auth.plugin";
import { Workspace } from "@gen/prismabox/Workspace";
import { prisma } from "@/database/client";

export const workspacePlugin = new Elysia({ name: "workspace.plugin" }).derive(
  { as: "scoped" },
  async function workspace({
    params,
  }): Promise<{ workspace: typeof Workspace.static }> {
    if (!params?.workspaceId) {
      return { workspace: null } as unknown as {
        workspace: typeof Workspace.static;
      };
    }

    const workspace = await prisma.workspace.findFirst({
      where: {
        id: params.workspaceId,
      },
      include: {
        settings: true,
        members: true,
        createdBy: true,
      },
    });

    if (!workspace) {
      throw status(404, WorkspaceModel.WorkspaceNotFoundResponse);
    }

    return { workspace };
  }
);

export const workspaces = new Elysia({
  prefix: "/workspaces",
  name: "workspaces",
})
  .use(authJwt)
  .use(workspacePlugin)
  .post(
    "/",
    ({ body, user, authorize }) =>
      WorkspaceService.create(body, { user, authorize }),
    {
      body: WorkspaceModel.CreateWorkspaceRequest,
      response: {
        200: WorkspaceModel.CreateWorkspaceResponse,
      },
    }
  )
  .patch(
    "/:workspaceId",
    ({ body, user, authorize, workspace }) =>
      WorkspaceService.update(body, { user, authorize }, { workspace }),
    {
      body: WorkspaceModel.UpdateWorkspaceRequest,
      response: {
        200: WorkspaceModel.UpdateWorkspaceResponse,
        422: t.Union([
          WorkspaceModel.WorkspaceUpdateFailedResponse,
          WorkspaceModel.WorkspaceSlugTakenResponse,
        ]),
      },
    }
  );
