package com.ideate.api.dto;

import java.util.List;
import java.util.Map;

public final class ApiDtos {
    private ApiDtos() {}

    public record CreateWorkspaceRequest(String name, String persona) {}
    public record UpdateWorkspaceBody(String persona) {}
    public record PinBody(String objectId) {}
    public record CloneWorkspaceBody(String name, String persona) {}

    public record CreateObjectBody(
            String type,
            String title,
            String summary,
            String body,
            String branchId,
            String origin,
            String derivedVia,
            String objectCategory,
            Double canvasX,
            Double canvasY,
            List<String> tags,
            List<String> derivedFrom,
            Map<String, Object> details
    ) {}

    public record UpdateObjectBody(
            String type,
            String title,
            String summary,
            String body,
            String objectCategory,
            Boolean newVersion,
            Double canvasX,
            Double canvasY,
            List<String> tags,
            Map<String, Object> details
    ) {}

    public record CreateEdgeBody(String type, String fromObjectId, String toObjectId, String why, String branchId,
                                 String sourceWorkspaceId, String sourceObjectId) {}

    public record TurnBody(String content, String mode, String branchId, String jobClass, List<String> focusObjectIds,
                           List<String> attachmentIds, String talkRootId, String parentMessageId, String tipMessageId,
                           String editedFromId, String provider, String model, String reasoningEffort,
                           Boolean search, String compareGroupId, Boolean keepCompare) {}

    public record LinkAttachmentBody(String objectId) {}

    public record JobBody(String jobClass, String mode, String agent, List<String> focusObjectIds) {}

    public record AiSettingsBody(String provider, String model, String ollamaBaseUrl) {}

    public record FolderBody(String name, String parentId) {}

    public record DocumentBody(String folderId, String name, String url, String note) {}

    public record AttachBody(String objectId) {}

    public record BranchBody(String name, String parentBranchId) {}

    public record NewNodeBody(
            String type,
            String title,
            String summary,
            String body,
            String objectCategory,
            List<String> tags,
            Map<String, Object> details
    ) {}

    public record AbandonBody(String why, String becauseObjectId) {}

    public record PostureBody(String posture) {}

    public record AcceptEvaluationBody(String title) {}

    public record AddComponentBody(String title) {}

    public record ReuseBody(String localObjectId, String sourceWorkspaceId, String sourceObjectId) {}

    public record ReportBranchBody(String branchId) {}

    public record ReportExportBody(String format, List<String> diagrams) {}
}
