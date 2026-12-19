// 名前の入らない入口（des-giftcode.pages.dev）。届いたものはすべて Worker（des-giftcode-proxy）へそのまま渡す
export const onRequest = ({ request, env }) => env.PROXY.fetch(request);
