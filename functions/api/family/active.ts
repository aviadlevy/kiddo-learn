import { Context, handle, setActiveList } from "../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => setActiveList(request, env));
