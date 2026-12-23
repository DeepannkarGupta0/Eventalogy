import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../../../core/theme/app_colors.dart';
import '../../../../models/rfq_model.dart';
import '../../../../services/rfq_api_service.dart';
import '../widgets/decline_rfq_dialog.dart';
import '../widgets/payment_milestone_timeline_widget.dart';
import '../widgets/rfq_package_card.dart';

class EventProcurementScreen extends StatefulWidget {
  final String workflowId;
  final String? eventName;
  final String? rfqBatchId;
  final RfqApiService? apiService;

  const EventProcurementScreen({
    super.key,
    required this.workflowId,
    this.eventName,
    this.rfqBatchId,
    this.apiService,
  });

  @override
  State<EventProcurementScreen> createState() => _EventProcurementScreenState();
}

class _EventProcurementScreenState extends State<EventProcurementScreen> {
  late final RfqApiService _apiService;
  bool _isLoading = true;
  bool _isProcessingAction = false;
  bool _loadFailed = false;
  List<RfqPackageModel> _packages = [];
  String _selectedCategory = 'ALL';
  String _selectedStatus = 'ALL';
  bool _showTimeline = true;

  static const List<String> _categories = [
    'ALL',
    'Audio',
    'Lighting',
    'Video',
    'Rigging',
    'Power',
    'Staging',
    'Backline',
    'Other',
  ];

  @override
  void initState() {
    super.initState();
    _apiService = widget.apiService ?? RfqApiService();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _loadFailed = false;
    });

    try {
      final pkgs = await _apiService.getPackagesByWorkflow(widget.workflowId);
      if (mounted) {
        setState(() {
          _packages = pkgs;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _loadFailed = true;
          _isLoading = false;
        });
      }
    }
  }

  List<RfqPackageModel> get _filteredPackages {
    return _packages.where((pkg) {
      final matchesCategory =
          _selectedCategory == 'ALL' ||
          pkg.category.toLowerCase() == _selectedCategory.toLowerCase();

      final matchesStatus = switch (_selectedStatus) {
        'quoted' => pkg.status == 'quoted',
        'accepted' => pkg.status == 'accepted',
        'pending' => !pkg.isTerminal,
        _ => true,
      };

      return matchesCategory && matchesStatus;
    }).toList();
  }

  int get _totalEstimatedCostPaise =>
      _packages.fold(0, (acc, p) => acc + p.estimatedTotalPaise);

  int get _totalApprovedCostPaise => _packages
      .where((p) => p.status == 'accepted')
      .fold(
        0,
        (acc, p) => acc + (p.quotedAmountPaise ?? p.estimatedTotalPaise),
      );

  int get _acceptedCount =>
      _packages.where((p) => p.status == 'accepted').length;

  int get _quotedCount => _packages.where((p) => p.status == 'quoted').length;

  bool get _isBatchFullyAccepted =>
      _packages.isNotEmpty && _packages.every((p) => p.status == 'accepted');

  bool get _hasActiveFilters =>
      _selectedCategory != 'ALL' || _selectedStatus != 'ALL';

  String _rupees(int paise) {
    return '₹${NumberFormat('#,##,###', 'en_IN').format((paise / 100).round())}';
  }

  void _showMessage(String message, {bool isError = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        backgroundColor: isError ? AppColors.error : AppColors.surfaceLighter,
        content: Text(
          message,
          style: TextStyle(
            color: isError ? Colors.black : AppColors.textPrimary,
            fontWeight: FontWeight.w500,
          ),
        ),
      ),
    );
  }

  Future<void> _handleAcceptQuotation(RfqPackageModel package) async {
    final amount = _rupees(package.quotedAmountPaise ?? 0);
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        backgroundColor: AppColors.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: const BorderSide(color: AppColors.glassBorder),
        ),
        title: const Text(
          'Accept this quote?',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 17,
            fontWeight: FontWeight.w600,
          ),
        ),
        content: Text(
          'You are accepting $amount for "${package.title}". This adds a payment milestone for the amount so you can review it before paying.',
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 13.5,
            height: 1.45,
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text(
              'Cancel',
              style: TextStyle(color: AppColors.textSecondary),
            ),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: ElevatedButton.styleFrom(
              backgroundColor: AppColors.primary,
              foregroundColor: Colors.black,
              elevation: 0,
              minimumSize: const Size(0, 44),
              padding: const EdgeInsets.symmetric(horizontal: 18),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(10),
              ),
            ),
            child: const Text(
              'Accept quote',
              style: TextStyle(fontWeight: FontWeight.w600),
            ),
          ),
        ],
      ),
    );

    if (confirmed != true) return;

    setState(() => _isProcessingAction = true);

    try {
      final result = await _apiService.acceptQuotation(package.id);
      if (!mounted) return;
      setState(() {
        final idx = _packages.indexWhere((p) => p.id == package.id);
        if (idx != -1) {
          _packages[idx] =
              result.package ??
              package.copyWith(
                status: 'accepted',
                paymentMilestoneId: result.paymentMilestoneId,
              );
        }
        _isProcessingAction = false;
      });
      _showMessage('Quote accepted. A payment milestone has been added.');
    } catch (_) {
      if (!mounted) return;
      setState(() => _isProcessingAction = false);
      _showMessage(
        "Couldn't accept this quote. Check your connection and try again.",
        isError: true,
      );
    }
  }

  Future<void> _handleDeclineQuotation(RfqPackageModel package) async {
    final result = await showDialog<DeclineRfqResult?>(
      context: context,
      builder: (ctx) => DeclineRfqDialog(packageTitle: package.title),
    );
    if (result == null) return;

    setState(() => _isProcessingAction = true);

    try {
      final updatedPkg = await _apiService.declineQuotation(
        package.id,
        declineReason: result.reason,
      );

      if (!mounted) return;
      setState(() {
        final idx = _packages.indexWhere((p) => p.id == package.id);
        if (idx != -1) {
          _packages[idx] = updatedPkg;
        }
        _isProcessingAction = false;
      });
      _showMessage('Quote declined.');
    } catch (_) {
      if (!mounted) return;
      setState(() => _isProcessingAction = false);
      _showMessage(
        "Couldn't decline this quote. Check your connection and try again.",
        isError: true,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isDesktop = MediaQuery.of(context).size.width >= 960;

    return Scaffold(
      backgroundColor: AppColors.background,
      appBar: AppBar(
        backgroundColor: AppColors.background,
        elevation: 0,
        scrolledUnderElevation: 0,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Vendor quotes',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            if (widget.eventName != null && widget.eventName!.trim().isNotEmpty)
              Text(
                widget.eventName!,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(
                  color: AppColors.textSecondary,
                  fontSize: 12.5,
                ),
              ),
          ],
        ),
        actions: [
          IconButton(
            icon: const Icon(
              Icons.refresh_rounded,
              color: AppColors.textPrimary,
            ),
            tooltip: 'Refresh quotes',
            onPressed: _isLoading ? null : _loadData,
          ),
          const SizedBox(width: 4),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, color: AppColors.glassBorder),
        ),
      ),
      body: _isLoading
          ? const Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            )
          : _loadFailed
          ? _buildErrorView()
          : RefreshIndicator(
              color: AppColors.primary,
              backgroundColor: AppColors.surface,
              onRefresh: _loadData,
              child: SingleChildScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: EdgeInsets.fromLTRB(
                  isDesktop ? 28 : 16,
                  isDesktop ? 24 : 16,
                  isDesktop ? 28 : 16,
                  40,
                ),
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 1120),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Quotes & payments',
                          style: TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 20,
                            fontWeight: FontWeight.w700,
                            letterSpacing: -0.3,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Compare vendor quotes, accept the ones you want, and track payment milestones.',
                          style: TextStyle(
                            color: AppColors.textSecondary,
                            fontSize: 13.5,
                            height: 1.45,
                          ),
                        ),
                        const SizedBox(height: 18),
                        _buildSummaryCard(),
                        const SizedBox(height: 24),
                        _buildMilestonesHeader(),
                        if (_showTimeline) ...[
                          const SizedBox(height: 10),
                          PaymentMilestoneTimelineWidget(
                            packages: _packages,
                            isBatchFullyAccepted: _isBatchFullyAccepted,
                            totalEstimatedCostPaise: _totalEstimatedCostPaise,
                            totalApprovedCostPaise: _totalApprovedCostPaise,
                          ),
                        ],
                        const SizedBox(height: 28),
                        _buildPackagesHeader(),
                        const SizedBox(height: 12),
                        _buildFilters(),
                        const SizedBox(height: 16),
                        if (_filteredPackages.isEmpty)
                          _buildEmptyPackagesView()
                        else
                          ListView.builder(
                            shrinkWrap: true,
                            physics: const NeverScrollableScrollPhysics(),
                            itemCount: _filteredPackages.length,
                            itemBuilder: (context, index) {
                              final pkg = _filteredPackages[index];
                              return RfqPackageCard(
                                package: pkg,
                                isProcessing: _isProcessingAction,
                                onAccept: _handleAcceptQuotation,
                                onDecline: _handleDeclineQuotation,
                              );
                            },
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
    );
  }

  Widget _buildSummaryCard() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 40,
            runSpacing: 16,
            children: [
              _summaryValue(
                'Total estimate',
                _rupees(_totalEstimatedCostPaise),
                AppColors.textPrimary,
              ),
              _summaryValue(
                'Accepted so far',
                _rupees(_totalApprovedCostPaise),
                AppColors.success,
              ),
              _summaryValue(
                'Quotes to review',
                '$_quotedCount',
                _quotedCount > 0 ? AppColors.primary : AppColors.textPrimary,
              ),
            ],
          ),
          const SizedBox(height: 18),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: _packages.isEmpty ? 0 : _acceptedCount / _packages.length,
              backgroundColor: AppColors.surfaceLighter,
              valueColor: const AlwaysStoppedAnimation<Color>(
                AppColors.success,
              ),
              minHeight: 6,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            _packages.isEmpty
                ? 'No packages yet'
                : _isBatchFullyAccepted
                ? 'All $_acceptedCount packages accepted'
                : '$_acceptedCount of ${_packages.length} packages accepted · ${_packages.length - _acceptedCount} still open',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 12.5,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }

  Widget _summaryValue(String label, String value, Color valueColor) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          label,
          style: const TextStyle(
            color: AppColors.textSecondary,
            fontSize: 12.5,
            fontWeight: FontWeight.w500,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          value,
          style: TextStyle(
            color: valueColor,
            fontSize: 22,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.3,
          ),
        ),
      ],
    );
  }

  Widget _buildMilestonesHeader() {
    return Wrap(
      alignment: WrapAlignment.spaceBetween,
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 12,
      runSpacing: 6,
      children: [
        const Text(
          'Payment milestones',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
        TextButton.icon(
          onPressed: () => setState(() => _showTimeline = !_showTimeline),
          icon: Icon(
            _showTimeline
                ? Icons.visibility_off_outlined
                : Icons.visibility_outlined,
            size: 16,
            color: AppColors.textSecondary,
          ),
          label: Text(
            _showTimeline ? 'Hide milestones' : 'Show milestones',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              fontWeight: FontWeight.w500,
            ),
          ),
          style: TextButton.styleFrom(
            minimumSize: const Size(0, 44),
            padding: const EdgeInsets.symmetric(horizontal: 10),
          ),
        ),
      ],
    );
  }

  Widget _buildPackagesHeader() {
    return Wrap(
      crossAxisAlignment: WrapCrossAlignment.center,
      spacing: 10,
      runSpacing: 6,
      children: [
        const Text(
          'Quote packages',
          style: TextStyle(
            color: AppColors.textPrimary,
            fontSize: 15,
            fontWeight: FontWeight.w600,
          ),
        ),
        Text(
          '${_packages.length} ${_packages.length == 1 ? 'package' : 'packages'}',
          style: const TextStyle(color: AppColors.textSecondary, fontSize: 13),
        ),
        if (_quotedCount > 0)
          Text(
            '· $_quotedCount ready to review',
            style: const TextStyle(
              color: AppColors.primary,
              fontSize: 13,
              fontWeight: FontWeight.w500,
            ),
          ),
      ],
    );
  }

  Widget _buildFilters() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (final cat in _categories)
                Padding(
                  padding: const EdgeInsets.only(right: 8),
                  child: _buildChip(
                    label: cat == 'ALL' ? 'All categories' : cat,
                    isSelected: _selectedCategory == cat,
                    onTap: () => setState(() => _selectedCategory = cat),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 8),
        SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              _buildChip(
                label: 'All statuses',
                isSelected: _selectedStatus == 'ALL',
                onTap: () => setState(() => _selectedStatus = 'ALL'),
              ),
              const SizedBox(width: 8),
              _buildChip(
                label: 'Needs review ($_quotedCount)',
                isSelected: _selectedStatus == 'quoted',
                onTap: () => setState(() => _selectedStatus = 'quoted'),
              ),
              const SizedBox(width: 8),
              _buildChip(
                label: 'Accepted ($_acceptedCount)',
                isSelected: _selectedStatus == 'accepted',
                onTap: () => setState(() => _selectedStatus = 'accepted'),
              ),
              const SizedBox(width: 8),
              _buildChip(
                label: 'Pending',
                isSelected: _selectedStatus == 'pending',
                onTap: () => setState(() => _selectedStatus = 'pending'),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildChip({
    required String label,
    required bool isSelected,
    required VoidCallback onTap,
  }) {
    return Material(
      key: Key('procurement_filter_$label'),
      color: isSelected ? AppColors.primary : AppColors.surface,
      borderRadius: BorderRadius.circular(20),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(20),
        child: Container(
          constraints: const BoxConstraints(minHeight: 36),
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: isSelected ? AppColors.primary : AppColors.glassBorder,
            ),
          ),
          child: Text(
            label,
            style: TextStyle(
              color: isSelected ? Colors.black : AppColors.textSecondary,
              fontSize: 13,
              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildEmptyPackagesView() {
    final hasFilters = _hasActiveFilters;
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(vertical: 36, horizontal: 22),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.request_quote_outlined,
            size: 36,
            color: AppColors.textSecondary,
          ),
          const SizedBox(height: 14),
          Text(
            hasFilters ? 'No quotes match these filters' : 'No quotes yet',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            hasFilters ? 'Try clearing the category or status filter.' : 'When vendor quotes are requested for this event, they will appear here for review.',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              height: 1.45,
            ),
          ),
          if (hasFilters) ...[
            const SizedBox(height: 16),
            OutlinedButton(
              onPressed: () {
                setState(() {
                  _selectedCategory = 'ALL';
                  _selectedStatus = 'ALL';
                });
              },
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.textPrimary,
                side: const BorderSide(color: AppColors.glassBorder),
                minimumSize: const Size(0, 44),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(10),
                ),
              ),
              child: const Text('Clear filters'),
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildErrorView() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 420),
          child: Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(vertical: 32, horizontal: 22),
            decoration: BoxDecoration(
              color: AppColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.glassBorder),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const Icon(
                  Icons.cloud_off_rounded,
                  color: AppColors.textSecondary,
                  size: 34,
                ),
                const SizedBox(height: 12),
                const Text(
                  "Couldn't load vendor quotes",
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Check your connection and try again.',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    color: AppColors.textSecondary,
                    fontSize: 13.5,
                    height: 1.45,
                  ),
                ),
                const SizedBox(height: 18),
                ElevatedButton.icon(
                  onPressed: _loadData,
                  icon: const Icon(Icons.refresh_rounded, size: 17),
                  label: const Text(
                    'Try again',
                    style: TextStyle(fontWeight: FontWeight.w600),
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AppColors.primary,
                    foregroundColor: Colors.black,
                    elevation: 0,
                    minimumSize: const Size(0, 46),
                    padding: const EdgeInsets.symmetric(horizontal: 22),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(10),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
