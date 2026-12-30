import type { ChannelResponseDto } from "../api/channel.dto";
export const EVENT_CHANNEL_TYPE = "EVENT";
export function findEventChannel(channels?: ChannelResponseDto[]) {
  return (
    channels?.find((channel) => channel.channelType === EVENT_CHANNEL_TYPE && channel.isDefault) ??
    channels?.find((channel) => channel.channelType === EVENT_CHANNEL_TYPE) ??
    channels?.find((channel) => channel.name === "행사 정보")
  );
}
