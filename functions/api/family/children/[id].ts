import { Context, handle, removeChild, updateChild } from "../../../../server/family";

export const onRequestPut = ({ request, env, params }: Context) => handle(() => updateChild(request, env, params.id));
export const onRequestDelete = ({ request, env, params }: Context) => handle(() => removeChild(request, env, params.id));
