import { Context, createWordList, handle } from "../../../../server/family";

export const onRequestPost = ({ request, env }: Context) => handle(() => createWordList(request, env));
