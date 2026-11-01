import { Context, handle, resetCodes } from "../../../server/family";

export const onRequestPost = ({ request, env }: Context) => handle(() => resetCodes(request, env));
