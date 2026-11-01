import { Context, deleteWordList, handle, saveWordList } from "../../../../server/family";

export const onRequestPut = ({ request, env, params }: Context) => handle(() => saveWordList(request, env, params.id));
export const onRequestDelete = ({ request, env, params }: Context) => handle(() => deleteWordList(request, env, params.id));
