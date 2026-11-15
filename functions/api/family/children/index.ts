import { Context, addChild, handle } from "../../../../server/family";

export const onRequestPost = ({ request, env }: Context) => handle(() => addChild(request, env));
