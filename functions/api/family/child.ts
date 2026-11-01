import { Context, handle, renameChild } from "../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => renameChild(request, env));
