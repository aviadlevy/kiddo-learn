import { Context, handle, saveMockTestResult } from "../../../server/family";

export const onRequestPut = ({ request, env }: Context) => handle(() => saveMockTestResult(request, env));
