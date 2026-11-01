import { Context, handle, saveProgress } from "../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => saveProgress(request, env));
