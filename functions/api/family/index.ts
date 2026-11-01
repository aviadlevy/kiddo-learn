import { Context, createFamily, handle, readFamily } from "../../../server/family";

export const onRequestPost = ({ request, env }: Context) => handle(() => createFamily(request, env));
export const onRequestGet = ({ request, env }: Context) => handle(() => readFamily(request, env));
