import { Context, handle, writeWordBank } from "../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => writeWordBank(request, env));
