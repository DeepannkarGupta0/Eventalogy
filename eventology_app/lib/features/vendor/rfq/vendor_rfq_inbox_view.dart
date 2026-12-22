import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../models/rfq_model.dart';
import '../../../services/rfq_api_service.dart';
import '../vendor_session.dart';
import 'widgets/vendor_quotation_submission_dialog.dart';
import 'widgets/vendor_rfq_card.dart';

class VendorRfqInboxView extends StatefulWidget {
  final String? vendorId;
  final String? vendorName;
  final RfqApiService? apiService;

  const VendorRfqInboxView({
    super.key,
    this.vendorId,
    this.vendorName,
    this.apiService,
  });

  @override
  State<VendorRfqInboxView> createState() => _VendorRfqInboxViewState();
}

class _VendorRfqInboxViewState extends State<VendorRfqInboxView> {
  late final RfqApiService _apiService;
  List<RfqPackageModel> _packages = [];
  bool _isLoading = true;
  String? _errorMessage;
  String? _processingPackageId;

  String _selectedCategory = 'All';
  String _selectedStatus = 'All';

  final List<String> _categories = [
    'All',
    'Audio',
    'Lighting',
    'Video',
    'Rigging',
    'Power',
    'Staging',
    'Backline',
    'Other',
  ];

  final List<String> _statusFilters = [
    'All',
    'Open',
    'Acknowledged',
    'Quoted',
    'Awarded',
    'Declined',
  ];

  @override
  void initState() {
    super.initState();
    _apiService = widget.apiService ?? RfqApiService();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadPackages();
    });
  }

  String _resolveVendorId() {
    if (widget.vendorId != null && widget.vendorId!.isNotEmpty) {
      return widget.vendorId!;
    }
    try {
      final vendor = VendorSession.of(context);
      return vendor.vendorId;
    } catch (_) {
      return '';
    }
  }

  String _resolveVendorName() {
    if (widget.vendorName != null && widget.vendorName!.isNotEmpty) {
      return widget.vendorName!;
    }
    try {
      final vendor = VendorSession.of(context);
      return vendor.businessName;
    } catch (_) {
      return 'Vendor RFQ Inbox';
    }
  }

  Future<void> _loadPackages() async {
    setState(() {
      _isLoading = true;
      _errorMessage = null;
    });

    try {
      final vendorId = _resolveVendorId();
      final packages = await _apiService.getPackagesForVendor(vendorId);
      if (mounted) {
        setState(() {
          _packages = packages;
          _isLoading = false;
        });
      }
    } catch (_) {
      if (mounted) {
        setState(() {
          _isLoading = false;
          _errorMessage = 'failed';
        });
      }
    }
  }

  Future<void> _handleAcknowledge(RfqPackageModel package) async {
    final vendorId = _resolveVendorId();
    setState(() => _processingPackageId = package.id);

    try {
      final updated = await _apiService.acknowledgeRfq(package.id, vendorId);
      if (mounted) {
        setState(() {
          final idx = _packages.indexWhere((p) => p.id == package.id);
          if (idx != -1) {
            _packages[idx] = updated;
          }
          _processingPackageId = null;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            backgroundColor: AppColors.success,
            content: Text('Acknowledged receipt of ${package.title}'),
          ),
        );
      }
    } catch (_) {
      if (mounted) {
        setState(() => _processingPackageId = null);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text(
              "Couldn't acknowledge this request. Check your connection and try again.",
            ),
          ),
        );
      }
    }
  }

  Future<void> _handleQuote(RfqPackageModel package) async {
    final vendorId = _resolveVendorId();

    final result = await showDialog<bool>(
      context: context,
      barrierDismissible: false,
      builder: (ctx) => VendorQuotationSubmissionDialog(
        package: package,
        vendorId: vendorId,
        onSubmit:
            ({
              required int quotedAmountPaise,
              int? counterBidAmountPaise,
              List<RfqItemPriceModel>? itemPrices,
              String? notes,
              int? quoteValidityDays,
              String? deliveryCommitment,
            }) async {
              final updated = await _apiService.submitQuotation(
                package.id,
                vendorId: vendorId,
                quotedAmountPaise: quotedAmountPaise,
                counterBidAmountPaise: counterBidAmountPaise,
                itemPrices: itemPrices,
                notes: notes,
                quoteValidityDays: quoteValidityDays,
                deliveryCommitment: deliveryCommitment,
              );

              if (mounted) {
                setState(() {
                  final idx = _packages.indexWhere((p) => p.id == package.id);
                  if (idx != -1) {
                    _packages[idx] = updated;
                  }
                });
              }
            },
      ),
    );

    if (result == true && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Quote sent to the event team.')),
      );
    }
  }

  List<RfqPackageModel> get _filteredPackages {
    return _packages.where((pkg) {
      // Category filter
      if (_selectedCategory != 'All' && pkg.category != _selectedCategory) {
        return false;
      }
      // Status filter
      if (_selectedStatus == 'Open' && !pkg.isDispatched) {
        return false;
      }
      if (_selectedStatus == 'Acknowledged' && !pkg.isAcknowledged) {
        return false;
      }
      if (_selectedStatus == 'Quoted' && !pkg.isQuoted) {
        return false;
      }
      if (_selectedStatus == 'Awarded' && !pkg.isAccepted) {
        return false;
      }
      if (_selectedStatus == 'Declined' && !pkg.isDeclined) {
        return false;
      }
      return true;
    }).toList();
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
              'Quote requests',
              style: TextStyle(
                color: AppColors.textPrimary,
                fontSize: 16,
                fontWeight: FontWeight.w600,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              _resolveVendorName(),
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
            onPressed: _loadPackages,
            tooltip: 'Refresh quote requests',
          ),
          const SizedBox(width: 4),
        ],
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(color: AppColors.glassBorder, height: 1),
        ),
      ),
      body: _isLoading
          ? const Center(
              child: CircularProgressIndicator(color: AppColors.primary),
            )
          : _errorMessage != null
          ? _buildErrorView()
          : RefreshIndicator(
              color: AppColors.primary,
              backgroundColor: AppColors.surface,
              onRefresh: _loadPackages,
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
                    constraints: const BoxConstraints(maxWidth: 1040),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _buildSummaryMetrics(),
                        const SizedBox(height: 18),
                        _buildCategoryFilter(),
                        const SizedBox(height: 10),
                        _buildStatusFilter(),
                        const SizedBox(height: 20),
                        Text(
                          'Requests (${_filteredPackages.length})',
                          style: const TextStyle(
                            color: AppColors.textPrimary,
                            fontSize: 15,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                        const SizedBox(height: 12),
                        if (_filteredPackages.isEmpty)
                          _buildEmptyState()
                        else
                          ..._filteredPackages.map(
                            (pkg) => VendorRfqCard(
                              package: pkg,
                              isProcessing: _processingPackageId == pkg.id,
                              onAcknowledge: _handleAcknowledge,
                              onQuote: _handleQuote,
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
    );
  }

  Widget _buildSummaryMetrics() {
    final openCount = _packages.where((p) => p.isDispatched).length;
    final quotedCount = _packages.where((p) => p.isQuoted).length;
    final awardedCount = _packages.where((p) => p.isAccepted).length;

    final totalQuotedInr = _packages
        .where((p) => p.isQuoted)
        .fold<double>(0.0, (sum, p) => sum + (p.quotedAmountInr ?? 0.0));

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.glassBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Wrap(
            spacing: 24,
            runSpacing: 16,
            children: [
              _buildMetricTile(
                'Open requests',
                openCount.toString(),
                Icons.inbox_outlined,
                AppColors.primary,
              ),
              _buildMetricTile(
                'Quotes sent',
                quotedCount.toString(),
                Icons.send_outlined,
                AppColors.warning,
              ),
              _buildMetricTile(
                'Jobs won',
                awardedCount.toString(),
                Icons.verified_outlined,
                AppColors.success,
              ),
            ],
          ),
          if (totalQuotedInr > 0) ...[
            const SizedBox(height: 16),
            const Divider(color: AppColors.glassBorder, height: 1),
            const SizedBox(height: 14),
            Row(
              children: [
                const Expanded(
                  child: Text(
                    'Total quoted',
                    style: TextStyle(
                      color: AppColors.textSecondary,
                      fontSize: 13,
                    ),
                  ),
                ),
                Text(
                  '₹${totalQuotedInr.toStringAsFixed(0)}',
                  style: const TextStyle(
                    color: AppColors.textPrimary,
                    fontSize: 17,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildMetricTile(
    String label,
    String value,
    IconData icon,
    Color color,
  ) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 34,
          height: 34,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: AppColors.surfaceLighter,
            borderRadius: BorderRadius.circular(9),
            border: Border.all(color: AppColors.glassBorder),
          ),
          child: Icon(icon, size: 17, color: color),
        ),
        const SizedBox(width: 10),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(
              value,
              style: const TextStyle(
                color: AppColors.textPrimary,
                fontSize: 19,
                fontWeight: FontWeight.w700,
                height: 1.1,
              ),
            ),
            Text(
              label,
              style: const TextStyle(
                color: AppColors.textSecondary,
                fontSize: 12.5,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildCategoryFilter() {
    return SizedBox(
      height: 36,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _categories.length,
        separatorBuilder: (context, index) => const SizedBox(width: 8),
        itemBuilder: (context, idx) {
          final cat = _categories[idx];
          final isSelected = _selectedCategory == cat;

          return ChoiceChip(
            selected: isSelected,
            label: Text(cat == 'All' ? 'All categories' : cat),
            labelStyle: TextStyle(
              color: isSelected ? Colors.black : AppColors.textSecondary,
              fontSize: 12.5,
              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
            ),
            backgroundColor: AppColors.surface,
            selectedColor: AppColors.primary,
            side: BorderSide(
              color: isSelected ? AppColors.primary : AppColors.glassBorder,
            ),
            showCheckmark: false,
            padding: const EdgeInsets.symmetric(horizontal: 8),
            onSelected: (_) {
              setState(() => _selectedCategory = cat);
            },
          );
        },
      ),
    );
  }

  Widget _buildStatusFilter() {
    return SizedBox(
      height: 36,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: _statusFilters.length,
        separatorBuilder: (context, index) => const SizedBox(width: 8),
        itemBuilder: (context, idx) {
          final status = _statusFilters[idx];
          final isSelected = _selectedStatus == status;

          return ChoiceChip(
            selected: isSelected,
            label: Text(status == 'All' ? 'All statuses' : status),
            labelStyle: TextStyle(
              color: isSelected
                  ? AppColors.textPrimary
                  : AppColors.textSecondary,
              fontSize: 12.5,
              fontWeight: isSelected ? FontWeight.w600 : FontWeight.w500,
            ),
            backgroundColor: AppColors.surface,
            selectedColor: AppColors.surfaceHighlight,
            side: BorderSide(
              color: isSelected ? AppColors.textPrimary : AppColors.glassBorder,
            ),
            showCheckmark: false,
            padding: const EdgeInsets.symmetric(horizontal: 8),
            onSelected: (_) {
              setState(() => _selectedStatus = status);
            },
          );
        },
      ),
    );
  }

  Widget _buildEmptyState() {
    final hasFilters = _selectedCategory != 'All' || _selectedStatus != 'All';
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
            Icons.inbox_outlined,
            size: 34,
            color: AppColors.textSecondary,
          ),
          const SizedBox(height: 12),
          Text(
            hasFilters
                ? 'No requests match these filters'
                : 'No quote requests yet',
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AppColors.textPrimary,
              fontSize: 15,
              fontWeight: FontWeight.w600,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            hasFilters ? 'Try clearing the category or status filter.' : 'When an event team invites you to quote, the request will appear here.',
            style: const TextStyle(
              color: AppColors.textSecondary,
              fontSize: 13,
              height: 1.45,
            ),
            textAlign: TextAlign.center,
          ),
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
                  size: 32,
                  color: AppColors.textSecondary,
                ),
                const SizedBox(height: 12),
                const Text(
                  "Couldn't load quote requests",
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
                  onPressed: _loadPackages,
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
