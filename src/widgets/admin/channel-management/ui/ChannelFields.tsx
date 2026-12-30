import type { Dispatch, SetStateAction } from "react";
import type { ChannelAccessLevel, ChannelType } from "@fsd/entities/content/channel";
import { CheckLabel, Label, TextInput } from "@fsd/shared/ui/admin-controls";
import type { ChannelFormState } from "../model/useAdminChannels";
import { ChannelSelect } from "./AdminChannelsSection.styles";

const CHANNEL_TYPE_OPTIONS: ChannelType[] = [
  "NOTICE",
  "EVENT",
  "RESOURCE",
  "CLASSROOM",
  "DEPARTMENT",
  "GUIDE",
  "CUSTOM",
];

type ChannelFieldsProps = {
  form: ChannelFormState;
  disabled: boolean;
  setChannelForm: Dispatch<SetStateAction<ChannelFormState>>;
};

export function ChannelFields({ form, disabled, setChannelForm }: ChannelFieldsProps) {
  return (
    <>
      <Label>
        이름
        <TextInput
          value={form.name}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({ ...current, name: event.target.value }))
          }
          required
        />
      </Label>
      <Label>
        설명
        <TextInput
          value={form.description}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({ ...current, description: event.target.value }))
          }
        />
      </Label>
      <Label>
        유형
        <ChannelSelect
          value={form.channelType}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({
              ...current,
              channelType: event.target.value as ChannelType,
            }))
          }
        >
          {CHANNEL_TYPE_OPTIONS.map((channelType) => (
            <option key={channelType} value={channelType}>
              {channelType}
            </option>
          ))}
        </ChannelSelect>
      </Label>
      <Label>
        접근 수준
        <ChannelSelect
          value={form.accessLevel}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({
              ...current,
              accessLevel: event.target.value as ChannelAccessLevel,
            }))
          }
        >
          <option value="CLOSED">CLOSED</option>
          <option value="READ_ONLY">READ_ONLY</option>
          <option value="READ_COMMENT">READ_COMMENT</option>
          <option value="READ_WRITE">READ_WRITE</option>
        </ChannelSelect>
      </Label>
      <CheckLabel>
        <input
          type="checkbox"
          checked={form.allowGuestRead}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({ ...current, allowGuestRead: event.target.checked }))
          }
        />{" "}
        게스트 읽기
      </CheckLabel>
      <CheckLabel>
        <input
          type="checkbox"
          checked={form.isDefault}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({ ...current, isDefault: event.target.checked }))
          }
        />{" "}
        기본 채널
      </CheckLabel>
      <CheckLabel>
        <input
          type="checkbox"
          checked={form.isActive}
          disabled={disabled}
          onChange={(event) =>
            setChannelForm((current) => ({ ...current, isActive: event.target.checked }))
          }
        />{" "}
        활성
      </CheckLabel>
    </>
  );
}
