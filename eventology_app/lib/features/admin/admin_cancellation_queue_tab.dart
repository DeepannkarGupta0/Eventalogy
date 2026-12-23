import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../core/theme/app_colors.dart';
import '../../models/cancellation_model.dart';
import '../../services/cancellation_api_service.dart';
import 'admin_widgets.dart';

class AdminCancellationQueueView extends StatefulWidget {
  final CancellationApiService? apiService;

  const AdminCancellationQueueView({super.key, this.apiService});

  @override
  State<AdminCancellationQueueView> createState() =>
      _AdminCancellationQueueViewState();
}

class _AdminCancellationQueueViewState
    extends State<AdminCancellationQueueView> {
  late final CancellationApiService _apiService;
  bool _isLoading = true;
  String? _errorMessage;
  List<CancellationRequestModel> _queue = [];

  String _searchQuery = '';
  String _statusFilter = 'All';

  @override
  void initState() {
    super.initState();
    _apiService = widget.apiService ?? cancellationApiService;
    _loadQueue();
  }

  Future<void> _loadQueue() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final items = await _apiService.fetchAdminQueue(
        status: _statusFilter != 'All' ? _statusFilter : null,
      );
      if (mounted) {
        setState(() {
          _queue = items;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _errorMessage = 'load_failed';
          _isLoading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _buildFilters(),
        Expanded(child: _buildContent()),
      ],
    );
  }

  Widget _buildFilters() {
    return Container(
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.glassBorder)),
      ),
      child: AdminFilterBar(
        search: TextField(
          key: const Key('admin_cancellation_search_input'),
          style: const TextStyle(color: AppColors.textPrimary, fontSize: 14),
          decoration: InputDecoration(
            hintText: 'Search bookings, customers or requests',
            hintStyle: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13.5,
            ),
            prefixIcon: const Icon(
              Icons.search,
              size: 20,
              color: AppColors.textSecondary,
            ),
            filled: true,
            fillColor: AppColors.surfaceLighter,
            isDense: true,
            border: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: AppColors.glassBorder),
            ),
            enabledBorder: OutlineInputBorder(
              borderRadius: BorderRadius.circular(10),
              borderSide: const BorderSide(color: AppColors.glassBorder),
            ),
            contentPadding: const EdgeInsets.symmetric(
              horizontal: 12,
              vertical: 12,
            ),
          ),
          onChanged: (val) => setState(() => _searchQuery = val.trim()),
        ),
        controls: [
          adminDropdown<String>(
            value: _statusFilter,
            items:
                [
                  'All',
                  'cancellation_requested',
                  'cancellation_approved',
                  'cancellation_rejected',
                  'cancellation_completed',
                  'request_withdrawn',
                ].map((s) {
                  return DropdownMenuItem(
                    value: s,
                    child: Text(_formatFilterLabel(s)),
                  );
                }).toList(),
            onChanged: (val) {
              if (val != null) {
                setState(() => _statusFilter = val);
                _loadQueue();
              }
            },
          ),
          IconButton(
            icon: const Icon(Icons.refresh, color: AppColors.primary),
            tooltip: 'Refresh queue',
            onPressed: _loadQueue,
          ),
        ],
      ),
    );
  }

  String _shortRef(String value) {
    final trimmed = value.trim();
    if (trimmed.isEmpty) return 'Not set';
    if (trimmed.length <= 8) return trimmed.toUpperCase();
    return '${trimmed.substring(0, 8).toUpperCase()}...';
  }

  String _humanize(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Not set';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  String _formatFilterLabel(String status) {
    switch (status) {
      case 'cancellation_requested':
        return 'Pending Review';
      case 'cancellation_approved':
        return 'Approved';
      case 'cancellation_rejected':
        return 'Rejected';
      case 'cancellation_completed':
        return 'Completed';
      case 'request_withdrawn':
        return 'Withdrawn';
      default:
        return 'All Requests';
    }
  }

  Widget _buildContent() {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: AppColors.primary),
      );
    }

    if (_errorMessage != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                "Couldn't load cancellation requests. Check your connection and try again.",
                textAlign: TextAlign.center,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 13.5,
                ),
              ),
              const SizedBox(height: 12),
              ElevatedButton(onPressed: _loadQueue, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    var filtered = _queue;
    if (_searchQuery.isNotEmpty) {
      filtered = filtered.where((r) {
        return r.bookingId.toLowerCase().contains(_searchQuery.toLowerCase()) ||
            r.customerId.toLowerCase().contains(_searchQuery.toLowerCase()) ||
            r.requestId.toLowerCase().contains(_searchQuery.toLowerCase()) ||
            r.vendorId.toLowerCase().contains(_searchQuery.toLowerCase());
      }).toList();
    }

    if (filtered.isEmpty) {
      return const Center(
        child: Padding(
          padding: EdgeInsets.all(32.0),
          child: Text(
            'No cancellation requests match the active filters.',
            style: TextStyle(color: AppColors.textSecondary),
          ),
        ),
      );
    }

    return ListView.builder(
      padding: const EdgeInsets.all(16),
      itemCount: filtered.length,
      itemBuilder: (context, index) {
        return _buildRequestCard(filtered[index]);
      },
    );
  }

  Widget _buildRequestCard(CancellationRequestModel req) {
    final formatter = NumberFormat('#,##,##0.00', 'en_IN');

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Request #${req.requestId.length > 8 ? req.requestId.substring(0, 8).toUpperCase() : req.requestId.toUpperCase()}',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 14,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Booking ${_shortRef(req.bookingId)} · Policy ${_humanize(req.calculation.windowTier)}',
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              _buildBadge(req),
            ],
          ),
          const SizedBox(height: 8),

          // Settlement Conflict Warning Banner
          if (req.hasSettlementConflict) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
              decoration: BoxDecoration(
                color: AppColors.warning.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(8),
                border: Border.all(
                  color: AppColors.warning.withValues(alpha: 0.3),
                ),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.warning_amber_rounded,
                    size: 16,
                    color: AppColors.warning,
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      req.settlementConflictDetails ?? 'This allocation already has a settlement in progress. Approving this cancellation may reverse approved settlements or send paid settlements for manual review.',
                      style: const TextStyle(
                        color: AppColors.primaryLight,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 8),
          ],

          const Divider(color: AppColors.glassBorder, height: 16),

          // Financial Amounts
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Gross Paid',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    Text(
                      '₹${formatter.format(req.calculation.grossPaidINR)}',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Deduction',
                      style: TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    Text(
                      '- ₹${formatter.format(req.calculation.deductionINR)}',
                      style: const TextStyle(
                        color: AppColors.error,
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      req.isApproved
                          ? 'Approved Refund'
                          : (req.isRefundConfirmed
                                ? 'Refund Executed'
                                : 'Estimated Refund'),
                      style: const TextStyle(
                        color: AppColors.textSecondary,
                        fontSize: 12,
                      ),
                    ),
                    Text(
                      req.calculation.approvedRefundINR != null
                          ? '₹${formatter.format(req.calculation.approvedRefundINR!)}'
                          : '₹${formatter.format(req.calculation.refundEstimateINR)}',
                      style: const TextStyle(
                        color: AppColors.success,
                        fontSize: 13,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),

          // Customer Reason Snippet
          Text(
            'Reason: ${req.reason}',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12,
            ),
          ),
          const SizedBox(height: 12),

          // Action Button
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              key: Key('admin_review_btn_${req.requestId}'),
              onPressed: () => _openReviewDialog(req),
              icon: const Icon(Icons.gavel_rounded, size: 16),
              label: Text(
                req.isPendingReview
                    ? 'Review & Decide'
                    : (req.refundStatus == 'refund_approved'
                          ? 'Execute Refund'
                          : 'View Decision Audit'),
                style: const TextStyle(
                  fontWeight: FontWeight.bold,
                  fontSize: 12,
                ),
              ),
              style: ElevatedButton.styleFrom(
                backgroundColor: req.isPendingReview
                    ? AppColors.primary
                    : AppColors.surfaceLighter,
                foregroundColor: req.isPendingReview
                    ? Colors.black
                    : AppColors.textPrimary,
                padding: const EdgeInsets.symmetric(vertical: 10),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
            ),
          ),
          Material(
            color: Colors.transparent,
            child: Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                childrenPadding: const EdgeInsets.only(bottom: 4),
                visualDensity: VisualDensity.compact,
                title: const Text(
                  'Record IDs',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.w500,
                  ),
                ),
                children: [
                  _detailRow('Request ID', req.requestId),
                  _detailRow('Booking ID', req.bookingId),
                  _detailRow('Customer ID', req.customerId),
                  _detailRow('Vendor ID', req.vendorId),
                  if (req.allocationId != null)
                    _detailRow('Allocation ID', req.allocationId!),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 96,
            child: Text(
              label,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
          ),
          Expanded(
            child: SelectableText(
              value.isEmpty ? 'Not set' : value,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildBadge(CancellationRequestModel req) {
    Color color;
    String label = req.statusDisplayLabel;

    if (req.isApproved) {
      color = AppColors.success;
    } else if (req.isRejected) {
      color = AppColors.error;
    } else if (req.isPendingReview) {
      color = AppColors.warning;
    } else {
      color = AppColors.textSecondary;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.15),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 12,
          fontWeight: FontWeight.bold,
        ),
      ),
    );
  }

  void _openReviewDialog(CancellationRequestModel req) {
    showDialog(
      context: context,
      builder: (ctx) => _AdminCancellationDecisionDialog(
        request: req,
        apiService: _apiService,
        onSuccess: _loadQueue,
      ),
    );
  }
}

class _AdminCancellationDecisionDialog extends StatefulWidget {
  final CancellationRequestModel request;
  final CancellationApiService apiService;
  final VoidCallback onSuccess;

  const _AdminCancellationDecisionDialog({
    required this.request,
    required this.apiService,
    required this.onSuccess,
  });

  @override
  State<_AdminCancellationDecisionDialog> createState() =>
      _AdminCancellationDecisionDialogState();
}

class _AdminCancellationDecisionDialogState
    extends State<_AdminCancellationDecisionDialog> {
  final _reasonCtrl = TextEditingController();
  final _notesCtrl = TextEditingController();
  final _refundPaiseCtrl = TextEditingController();

  String _refundDecision = 'approve_refund';
  bool _isSubmitting = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final estRefund = widget.request.calculation.refundEstimatePaise;
    _refundPaiseCtrl.text = (estRefund / 100).toStringAsFixed(2);
  }

  @override
  void dispose() {
    _reasonCtrl.dispose();
    _notesCtrl.dispose();
    _refundPaiseCtrl.dispose();
    super.dispose();
  }

  Future<bool> _askConfirm({
    required String title,
    required String message,
    required String confirmLabel,
    required Key confirmKey,
    bool destructive = false,
  }) async {
    final result = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
        title: Text(
          title,
          style: const TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        content: Text(
          message,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13.5,
            height: 1.4,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(ctx, false),
            child: const Text('Cancel'),
          ),
          ElevatedButton(
            key: confirmKey,
            onPressed: () => Navigator.pop(ctx, true),
            style: ElevatedButton.styleFrom(
              backgroundColor: destructive
                  ? AppColors.error
                  : AppColors.primary,
              foregroundColor: Colors.black,
            ),
            child: Text(confirmLabel),
          ),
        ],
      ),
    );
    return result == true;
  }

  Future<void> _approve() async {
    final reason = _reasonCtrl.text.trim();
    if (reason.isEmpty) {
      setState(() => _error = 'Decision reason is required.');
      return;
    }

    int? paise;
    if (_refundDecision == 'approve_refund') {
      final rupees = double.tryParse(_refundPaiseCtrl.text.trim());
      if (rupees == null || rupees < 0) {
        setState(() => _error = 'Enter a valid refund amount.');
        return;
      }
      paise = (rupees * 100).round();
    }

    final confirmed = await _askConfirm(
      title: 'Approve this cancellation?',
      message: 'The decision is saved and the reason is shared with the customer and vendor.',
      confirmLabel: 'Approve cancellation',
      confirmKey: const Key('confirm_approval_dialog_btn'),
    );
    if (!confirmed || !mounted) return;

    setState(() {
      _isSubmitting = true;
      _error = null;
    });

    try {
      await widget.apiService.approveCancellation(
        requestId: widget.request.requestId,
        decisionReason: reason,
        adminInternalNotes: _notesCtrl.text.trim(),
        refundDecision: _refundDecision,
        approvedRefundPaise: paise,
      );

      if (mounted) {
        Navigator.of(context).pop();
        widget.onSuccess();
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Cancellation approved.')));
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _error = "Couldn't approve this cancellation. Check your connection and try again.";
          _isSubmitting = false;
        });
      }
    }
  }

  Future<void> _reject() async {
    final reason = _reasonCtrl.text.trim();
    if (reason.isEmpty) {
      setState(() => _error = 'Decision reason is required.');
      return;
    }

    final confirmed = await _askConfirm(
      title: 'Reject this cancellation?',
      message: 'The request is closed as rejected and the reason is shared with the customer and vendor.',
      confirmLabel: 'Reject cancellation',
      confirmKey: const Key('confirm_rejection_dialog_btn'),
      destructive: true,
    );
    if (!confirmed || !mounted) return;

    setState(() {
      _isSubmitting = true;
      _error = null;
    });

    try {
      await widget.apiService.rejectCancellation(
        requestId: widget.request.requestId,
        decisionReason: reason,
        adminInternalNotes: _notesCtrl.text.trim(),
      );

      if (mounted) {
        Navigator.of(context).pop();
        widget.onSuccess();
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(const SnackBar(content: Text('Cancellation rejected.')));
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _error = "Couldn't reject this cancellation. Check your connection and try again.";
          _isSubmitting = false;
        });
      }
    }
  }

  Future<void> _executeRefund() async {
    final confirmed = await _askConfirm(
      title: 'Record this refund?',
      message: 'This records the refund in the internal ledger. Bank payout is not connected yet, so no money is sent automatically.',
      confirmLabel: 'Record refund',
      confirmKey: const Key('confirm_execute_refund_dialog_btn'),
    );
    if (!confirmed || !mounted) return;

    setState(() {
      _isSubmitting = true;
      _error = null;
    });

    try {
      await widget.apiService.executeRefund(widget.request.requestId);
      if (mounted) {
        Navigator.of(context).pop();
        widget.onSuccess();
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Refund recorded. Bank payout is not connected yet.'),
            backgroundColor: AppColors.success,
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _error = "Couldn't record this refund. Check your connection and try again.";
          _isSubmitting = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final req = widget.request;
    final formatter = NumberFormat('#,##,##0.00', 'en_IN');

    return Dialog(
      backgroundColor: AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(20),
        side: const BorderSide(color: AppColors.glassBorder),
      ),
      insetPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 24),
      child: Container(
        constraints: const BoxConstraints(maxWidth: 580),
        padding: const EdgeInsets.all(20),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Expanded(
                    child: Text(
                      'Administrative Cancellation Review',
                      style: TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.bold,
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: 'Close review',
                    icon: const Icon(
                      Icons.close,
                      color: AppColors.textSecondary,
                      size: 20,
                    ),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
              const SizedBox(height: 6),
              Text(
                'Request ${_shortRef(req.requestId)} · Booking ${_shortRef(req.bookingId)}',
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                ),
              ),
              const SizedBox(height: 14),

              // Settlement Conflict Warning
              if (req.hasSettlementConflict) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.warning.withValues(alpha: 0.15),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(
                      color: AppColors.warning.withValues(alpha: 0.4),
                    ),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Row(
                        children: [
                          Icon(
                            Icons.warning_amber_rounded,
                            color: AppColors.warning,
                            size: 18,
                          ),
                          SizedBox(width: 8),
                          const Text(
                            'Settlement conflict',
                            style: TextStyle(
                              color: AppColors.primaryLight,
                              fontSize: 12.5,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        req.settlementConflictDetails ?? 'This allocation already has a settlement in progress. Approving this cancellation may reverse approved settlements or send paid settlements for manual review.',
                        style: const TextStyle(
                          color: AppColors.textSecondary,
                          fontSize: 12.5,
                          height: 1.35,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
              ],

              // Provenance Details
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.surfaceLighter,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    _buildRow('Customer', _shortRef(req.customerId)),
                    _buildRow('Vendor', _shortRef(req.vendorId)),
                    if (req.allocationId != null)
                      _buildRow('Allocation', _shortRef(req.allocationId!)),
                    _buildRow(
                      'Policy tier',
                      _humanize(req.calculation.windowTier),
                    ),
                    _buildRow(
                      'Gross paid',
                      '₹${formatter.format(req.calculation.grossPaidINR)}',
                    ),
                    _buildRow(
                      'Policy deduction',
                      '- ₹${formatter.format(req.calculation.deductionINR)} (${(req.calculation.deductionBps / 100).toStringAsFixed(0)}%)',
                      valueColor: AppColors.error,
                    ),
                    _buildRow(
                      'Refund estimate',
                      '₹${formatter.format(req.calculation.refundEstimateINR)}',
                      valueColor: AppColors.success,
                      isBold: true,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Customer reason: ${req.reason}',
                      style: const TextStyle(
                        color: AppColors.textPrimary,
                        fontSize: 12.5,
                        height: 1.35,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Material(
                      color: Colors.transparent,
                      child: Theme(
                        data: Theme.of(context)
                            .copyWith(dividerColor: Colors.transparent),
                        child: ExpansionTile(
                          tilePadding: EdgeInsets.zero,
                          childrenPadding: const EdgeInsets.only(bottom: 4),
                          visualDensity: VisualDensity.compact,
                          title: const Text(
                            'Record IDs',
                            style: TextStyle(
                              color: AppColors.textSecondary,
                              fontSize: 12.5,
                              fontWeight: FontWeight.w500,
                            ),
                          ),
                          children: [
                            _detailRow('Request ID', req.requestId),
                            _detailRow('Booking ID', req.bookingId),
                            _detailRow('Customer ID', req.customerId),
                            _detailRow('Vendor ID', req.vendorId),
                            if (req.allocationId != null)
                              _detailRow('Allocation ID', req.allocationId!),
                          ],
                        ),
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 16),

              // If Still Pending Review: Decision Controls
              if (req.isPendingReview) ...[
                const Text(
                  'Decision reason * (shared with customer and vendor)',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 6),
                TextField(
                  key: const Key('admin_decision_reason_input'),
                  controller: _reasonCtrl,
                  maxLines: 2,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: InputDecoration(
                    hintText: 'Explain the decision clearly...',
                    hintStyle: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                    ),
                    filled: true,
                    fillColor: AppColors.surfaceLighter,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
                const SizedBox(height: 12),

                const Text(
                  'Internal staff notes (not shown to customer or vendor)',
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 12.5,
                  ),
                ),
                const SizedBox(height: 6),
                TextField(
                  key: const Key('admin_internal_notes_input'),
                  controller: _notesCtrl,
                  maxLines: 2,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: InputDecoration(
                    hintText: 'Internal record, escalation details...',
                    hintStyle: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                    ),
                    filled: true,
                    fillColor: AppColors.surfaceLighter,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
                const SizedBox(height: 14),

                const Text(
                  'Refund decision',
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 12.5,
                    fontWeight: FontWeight.bold,
                  ),
                ),
                const SizedBox(height: 6),
                DropdownButtonFormField<String>(
                  initialValue: _refundDecision,
                  isExpanded: true,
                  dropdownColor: AppColors.surface,
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 13,
                  ),
                  decoration: InputDecoration(
                    filled: true,
                    fillColor: AppColors.surfaceLighter,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                  items: const [
                    DropdownMenuItem(
                      value: 'approve_refund',
                      child: Text('Approve refund'),
                    ),
                    DropdownMenuItem(
                      value: 'reject_refund',
                      child: Text('Reject refund (no money returned)'),
                    ),
                    DropdownMenuItem(
                      value: 'none',
                      child: Text('No refund (unpaid or ineligible)'),
                    ),
                  ],
                  onChanged: (val) {
                    if (val != null) setState(() => _refundDecision = val);
                  },
                ),

                if (_refundDecision == 'approve_refund') ...[
                  const SizedBox(height: 12),
                  const Text(
                    'Approved refund amount (₹) *',
                    style: TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12.5,
                    ),
                  ),
                  const SizedBox(height: 4),
                  TextField(
                    key: const Key('admin_approved_paise_input'),
                    controller: _refundPaiseCtrl,
                    keyboardType: const TextInputType.numberWithOptions(
                      decimal: true,
                    ),
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 13,
                    ),
                    decoration: InputDecoration(
                      hintText: 'For example: 57000 or 57000.00',
                      filled: true,
                      fillColor: AppColors.surfaceLighter,
                      border: OutlineInputBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
                ],

                if (_error != null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _error!,
                    style: const TextStyle(
                      color: AppColors.error,
                      fontSize: 12,
                    ),
                  ),
                ],

                const SizedBox(height: 20),

                // Decision Action Buttons
                Wrap(
                  spacing: 12,
                  runSpacing: 10,
                  children: [
                    OutlinedButton(
                      key: const Key('confirm_reject_cancellation_btn'),
                      onPressed: _isSubmitting ? null : _reject,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.error,
                        side: const BorderSide(color: AppColors.error),
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 12,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      child: const Text('Reject cancellation'),
                    ),
                    ElevatedButton(
                      key: const Key('confirm_approve_cancellation_btn'),
                      onPressed: _isSubmitting ? null : _approve,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.success,
                        foregroundColor: AppColors.textPrimary,
                        padding: const EdgeInsets.symmetric(
                          horizontal: 18,
                          vertical: 12,
                        ),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(8),
                        ),
                      ),
                      child: _isSubmitting
                          ? const SizedBox(
                              height: 16,
                              width: 16,
                              child: CircularProgressIndicator(
                                color: AppColors.textPrimary,
                                strokeWidth: 2,
                              ),
                            )
                          : const Text(
                              'Approve cancellation',
                              style: TextStyle(fontWeight: FontWeight.bold),
                            ),
                    ),
                  ],
                ),
              ] else if (req.refundStatus == 'refund_approved') ...[
                // Refund Recording Action
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.info.withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(8),
                    border: Border.all(
                      color: AppColors.info.withValues(alpha: 0.3),
                    ),
                  ),
                  child: const Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Refund recording',
                        style: TextStyle(
                          color: AppColors.info,
                          fontSize: 12.5,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                      SizedBox(height: 4),
                      Text(
                        'This records the refund in the internal ledger. Bank payout is not connected yet, so no external transfer is sent automatically.',
                        style: TextStyle(
                          color: AppColors.textPrimary,
                          fontSize: 12.5,
                          height: 1.35,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 16),
                SizedBox(
                  width: double.infinity,
                  child: ElevatedButton.icon(
                    key: const Key('confirm_execute_refund_btn'),
                    onPressed: _isSubmitting ? null : _executeRefund,
                    icon: const Icon(Icons.currency_rupee_rounded, size: 16),
                    label: _isSubmitting
                        ? const SizedBox(
                            height: 16,
                            width: 16,
                            child: CircularProgressIndicator(
                              color: AppColors.textPrimary,
                              strokeWidth: 2,
                            ),
                          )
                        : const Text(
                            'Record refund',
                            style: TextStyle(fontWeight: FontWeight.bold),
                          ),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.info,
                      foregroundColor: AppColors.textPrimary,
                      padding: const EdgeInsets.symmetric(vertical: 12),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(8),
                      ),
                    ),
                  ),
                ),
              ] else ...[
                // Already Decided / Historical View
                if (req.decisionReason != null) ...[
                  Text(
                    'Decision Note: ${req.decisionReason}',
                    style: const TextStyle(
                      color: AppColors.textPrimary,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 4),
                ],
                if (req.adminInternalNotes != null) ...[
                  Text(
                    'Internal Staff Notes: ${req.adminInternalNotes}',
                    style: const TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 12,
                      fontStyle: FontStyle.italic,
                    ),
                  ),
                  const SizedBox(height: 4),
                ],
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton(
                    onPressed: () => Navigator.of(context).pop(),
                    child: const Text('Close Review'),
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  String _shortRef(String value) {
    final trimmed = value.trim();
    if (trimmed.isEmpty) return 'Not set';
    if (trimmed.length <= 8) return trimmed.toUpperCase();
    return '${trimmed.substring(0, 8).toUpperCase()}...';
  }

  String _humanize(String value) {
    final cleaned = value.trim().replaceAll(RegExp(r'[_-]+'), ' ');
    if (cleaned.isEmpty) return 'Not set';
    return cleaned
        .split(' ')
        .where((part) => part.isNotEmpty)
        .map(
          (part) =>
              '${part[0].toUpperCase()}${part.length > 1 ? part.substring(1).toLowerCase() : ''}',
        )
        .join(' ');
  }

  Widget _detailRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 92,
            child: Text(
              label,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
              ),
            ),
          ),
          Expanded(
            child: SelectableText(
              value.isEmpty ? 'Not set' : value,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 12.5,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildRow(
    String label,
    String value, {
    bool isBold = false,
    Color? valueColor,
  }) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2.0),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: TextStyle(
              color: isBold ? AppColors.textPrimary : AppColors.textSecondary,
              fontSize: 12.5,
              fontWeight: isBold ? FontWeight.bold : FontWeight.normal,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.right,
              style: TextStyle(
                color: valueColor ?? AppColors.textPrimary,
                fontSize: isBold ? 12.5 : 12,
                fontWeight: isBold ? FontWeight.bold : FontWeight.w600,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
