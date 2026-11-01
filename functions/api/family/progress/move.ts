import { Context, handle, moveProgress } from "../../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => moveProgress(request, env));
