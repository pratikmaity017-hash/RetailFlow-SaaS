import {
  deactivateAccount,
  requestAccountDeletion,
  deactivateOrganization,
  requestOrganizationDeletion,
  recoverLifecycleResource,
} from "../services/lifecycle.service.js";

export async function deactivateAccountController(req, res, next) {
  try {
    const result = await deactivateAccount({
      userId: req.auth.userId,
      req,
      reauthentication: req.body,
    });
    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function requestAccountDeletionController(req, res, next) {
  try {
    const result = await requestAccountDeletion({
      userId: req.auth.userId,
      req,
      reauthentication: req.body,
    });

    return res.status(202).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function deactivateOrganizationController(req, res, next) {
  try {
    const result = await deactivateOrganization({
      organizationId: req.params.organizationId,
      userId: req.auth.userId,
      req,
      reauthentication: req.body,
    });

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function requestOrganizationDeletionController(req, res, next) {
  try {
    const result = await requestOrganizationDeletion({
      organizationId: req.params.organizationId,
      userId: req.auth.userId,
      req,
      reauthentication: req.body,
    });

    return res.status(202).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}

export async function recoverLifecycleResourceController(req, res, next) {
  try {
    const result = await recoverLifecycleResource({
      token: req.body.token,
      req,
    });

    return res.status(200).json({
      success: true,
      message: result.message,
      data: result,
    });
  } catch (error) {
    return next(error);
  }
}
