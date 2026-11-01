import { Context, handle, renameWordProgress } from "../../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => renameWordProgress(request, env));
