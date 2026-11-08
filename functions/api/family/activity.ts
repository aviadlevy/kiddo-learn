import { Context, handle, saveActivity } from "../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => saveActivity(request, env));
