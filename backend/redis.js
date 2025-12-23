import { createClient } from "redis";

const redis = createClient();
redis.connect();

export const redisSubscriber = createClient();
redisSubscriber.connect();

export default redis;
