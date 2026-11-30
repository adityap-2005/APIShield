import { withOrganizationWrite } from "../helpers/organizationWrite.js";
import { _validateLastProjectAdmin } from "../helpers/project.helper.js";
import ProjectMembership from "../models/projectMembership.model.js";
import { PROJECT_ROLES } from "../constants/projectRoles.js";
import ApiError from "../utils/ApiError.js";

import Membership from "../models/membership.model.js";

import auditLogService from "./auditLog.service.js";

import { MEMBERSHIP_STATUS } from "../constants/membershipStatus.js";
import { AUDIT_ACTIONS } from "../constants/auditActions.js";
import { AUDIT_ENTITY_TYPES } from "../constants/auditEntityTypes.js";

import {
    _getOrganizationById
} from "../helpers/organization.helper.js"

import {
    _getActiveMembership,
    _getMembershipById,
    _validateManagementPermission,
    _validateRole,
    _validateLastOwner
} from "../helpers/membership.helper.js"

class MembershipService {

    async leaveOrganization(userId, organizationId) {
        const membership =
            await _getActiveMembership(
                userId,
                organizationId
            );

        return withOrganizationWrite(organizationId, async (session) => {
            await this.validateDeactivation(membership, session);
            membership.status = MEMBERSHIP_STATUS.LEFT;
            membership.leftAt = new Date();
            await ProjectMembership.deleteMany({ membershipId: membership._id }, { session });
            return membership.save({ session });
        });
    }

    async validateDeactivation(membership, session) {
        const current = await Membership.findById(membership._id).session(session);
        if (!current || current.status !== MEMBERSHIP_STATUS.ACTIVE || current.role !== membership.role) {
            throw new ApiError(409, "Membership changed. Refresh and retry.");
        }
        await _validateLastOwner(current, session);
        const adminMemberships = await ProjectMembership.find({
            organizationId: current.organizationId,
            membershipId: current._id,
            role: PROJECT_ROLES.PROJECT_ADMIN
        }).session(session);
        for (const projectMembership of adminMemberships) {
            await _validateLastProjectAdmin(projectMembership, session);
        }
    }

    async getOrganizationMembers(
        userId,
        organizationId,
        { skip = 0, limit = 200 } = {}
    ) {
        await _getOrganizationById(organizationId);
        
        await _getActiveMembership(
            userId,
            organizationId
        );
        
        const memberships = await Membership.find({
            organizationId,
            status: MEMBERSHIP_STATUS.ACTIVE
        }).skip(skip).limit(limit)
        .populate(
            "userId",
            "name email avatar"
        )
        .sort({
                createdAt: 1,
                _id: 1
            });

            return memberships.map((membership) => ({
            membershipId: membership._id,
            user: membership.userId,
            role: membership.role,
            status: membership.status,
            joinedAt: membership.createdAt
        }));
        
    }
    
    async updateMemberRole(
        userId,
        organizationId,
        memberId,
        role
    ) {
        await _getOrganizationById(organizationId);
        
        const requesterMembership =
            await _getActiveMembership(
                userId,
                organizationId
            );
            
            const targetMembership =
            await _getMembershipById(
                memberId,
                organizationId
            );
            
            if (
                requesterMembership._id.equals(targetMembership._id)
        ) {
            throw new ApiError(
                400,
                "You cannot change your own role."
            );
        }
        
        _validateManagementPermission(
            requesterMembership,
            targetMembership
        );
        
        _validateRole(role);
        
        if (targetMembership.role === role) {
            throw new ApiError(
                400,
                "Member already has this role."
            );
        }

        const previousRole =
            targetMembership.role;

        targetMembership.role = role;

        await withOrganizationWrite(organizationId, async (session) => {
            const current = await Membership.findById(targetMembership._id).session(session);
            if (!current || current.status !== MEMBERSHIP_STATUS.ACTIVE || current.role !== previousRole) {
                throw new ApiError(409, "Membership changed. Refresh and retry.");
            }
            if (current.role !== role) await _validateLastOwner(current, session);
            await targetMembership.save({ session });
        });

        const actor =
            await auditLogService.getActor(userId);

        await auditLogService.log({
            organizationId,
            
            actor,
            
            action:
                AUDIT_ACTIONS.MEMBER_ROLE_CHANGED,

            entity: {
                id: targetMembership._id,
                type:
                AUDIT_ENTITY_TYPES.MEMBER,
                name:
                targetMembership._id.toString()
            },

            metadata: {
                membershipId:
                    targetMembership._id,

                    previousRole,

                    newRole:
                    targetMembership.role
            }
        });
        
        return {
            membershipId: targetMembership._id,
            user: targetMembership.userId,
            role: targetMembership.role,
            status: targetMembership.status
        };
    }
    
    async removeMember(
        userId,
        organizationId,
        memberId
    ) {
        await _getOrganizationById(
            organizationId
        );
        
        const requesterMembership =
        await _getActiveMembership(
                userId,
                organizationId
            );
            
            const targetMembership =
            await _getMembershipById(
                memberId,
                organizationId
            );
            
            if (
                requesterMembership._id.equals(
                    targetMembership._id
                )
        ) {
            throw new ApiError(
                400,
                "Use the leave organization endpoint to leave the organization."
            );
        }

        _validateManagementPermission(
            requesterMembership,
            targetMembership
        );
        

        
        const previousRole =
        targetMembership.role;
        
        targetMembership.status =
        MEMBERSHIP_STATUS.REMOVED;
        
        targetMembership.removedAt =
        new Date();
        
        targetMembership.removedBy =
        userId;
        
        await withOrganizationWrite(organizationId, async (session) => {
            await this.validateDeactivation(targetMembership, session);
            await ProjectMembership.deleteMany({ membershipId: targetMembership._id }, { session });
            await targetMembership.save({ session });
        });
        
        const actor =
            await auditLogService.getActor(userId);
            
            await auditLogService.log({
            organizationId,
            
            actor,
            
            action:
            AUDIT_ACTIONS.MEMBER_REMOVED,

            entity: {
                id: targetMembership._id,
                type:
                    AUDIT_ENTITY_TYPES.MEMBER,
                    name:
                    targetMembership._id.toString()
                },

                metadata: {
                membershipId:
                targetMembership._id,
                
                previousRole
            }
        });
    }

}

const membershipService = new MembershipService();

export default membershipService;