import 'dart:convert';

import 'package:eventology_app/models/production_artifact_model.dart';
import 'package:eventology_app/models/spatial_floorplan_model.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('TechnicalFloorplanModel.fromArtifact', () {
    test('parses backend SpatialLayoutModel JSON without falling back to mock', () {
      final layoutJson = {
        'venueId': 'venue-42',
        'venueName': 'Grand Crystal Ballroom',
        'workflowId': 'wf-123',
        'units': 'meters',
        'coordinateOrigin': 'top_left',
        'scale': 25,
        'boundary': {
          'lengthM': 44.0,
          'widthM': 28.0,
          'calculatedAreaM2': 1232.0,
        },
        'stage': {
          'boundary': {
            'x': 14.0,
            'y': 0.0,
            'width': 16.0,
            'height': 6.0,
            'label': 'Keynote Stage',
          },
          'heightM': 1.2,
          'clearanceZone': {
            'x': 14.0,
            'y': 6.0,
            'width': 16.0,
            'height': 2.0,
            'label': 'Stage Clearance',
          },
          'label': 'Keynote Stage',
        },
        'seatingBlock': {
          'boundary': {
            'x': 3.0,
            'y': 9.0,
            'width': 38.0,
            'height': 14.0,
            'label': 'Theatre Seating',
          },
          'arrangement': 'theatre_chairs_only',
          'occupantCount': 600,
          'rows': 2,
          'columns': 2,
          'unitFootprints': [
            {'x': 3.0, 'y': 9.0, 'width': 17.0, 'height': 5.0, 'label': 'Cluster L'},
            {'x': 24.0, 'y': 9.0, 'width': 17.0, 'height': 5.0, 'label': 'Cluster R'},
          ],
        },
        'circulationAisles': [
          {
            'id': 'aisle-center',
            'label': 'Center Aisle',
            'aisleType': 'center_aisle',
            'clearWidthM': 2.4,
            'boundary': {'x': 20.8, 'y': 9.0, 'width': 2.4, 'height': 14.0},
          },
        ],
        'equipmentZones': [
          {
            'id': 'eq-foh',
            'name': 'FOH Mix',
            'type': 'foh_console',
            'boundary': {'x': 19.0, 'y': 24.0, 'width': 6.0, 'height': 2.5},
          },
        ],
        'audioPositions': [
          {
            'id': 'pa-left',
            'name': 'L Line Array',
            'x': 13.0,
            'y': 5.5,
            'width': 1.2,
            'height': 1.2,
          },
        ],
        'columns': [
          {
            'id': 'col-1',
            'xM': 10.0,
            'yM': 15.0,
            'widthM': 0.8,
            'depthM': 0.8,
            'shape': 'rectangular',
            'confidence': 0.96,
          },
        ],
        'exits': [
          {
            'doorId': 'EX-1',
            'label': 'South Main Exit',
            'wall': 'south',
            'startPointM': {'x': 20.5, 'y': 28.0},
            'endPointM': {'x': 23.5, 'y': 28.0},
            'clearWidthM': 3.0,
            'isSubstandardAssemblyDoor': false,
            'swingDirection': 'outward',
          },
          {
            'doorId': 'EX-2',
            'label': 'West Service Door',
            'wall': 'west',
            'startPointM': {'x': 0.0, 'y': 12.0},
            'endPointM': {'x': 0.0, 'y': 13.4},
            'clearWidthM': 1.4,
            'isSubstandardAssemblyDoor': true,
            'swingDirection': 'inward',
          },
        ],
        'candidateEgressRoutes': [
          {
            'routeId': 'r-1',
            'label': 'Center to South',
            'fromZone': 'Seating',
            'toDoorId': 'EX-1',
            'waypointsM': [
              {'x': 22.0, 'y': 16.0},
              {'x': 22.0, 'y': 28.0},
            ],
            'totalTravelDistanceM': 12.0,
            'maxPermissibleTravelDistanceM': 30.0,
            'exceedsTravelDistanceLimit': false,
          },
        ],
        'lifeSafetyStatus': 'requires_review',
        'preliminaryScreeningPassed': false,
        'screeningFlags': ['EX-2 below 2.0m assembly threshold'],
      };

      final artifact = ProductionArtifact(
        artifactId: 'spatial-layout-wf-123-v1',
        type: 'spatial_layout',
        title: 'Ballroom Floorplan',
        summary: '44m x 28m layout',
        format: 'json',
        mimeType: 'application/json',
        content: jsonEncode(layoutJson),
        createdAt: '',
        updatedAt: '',
      );

      final model = TechnicalFloorplanModel.fromArtifact(artifact);

      expect(model.isMockFallback, isFalse);
      expect(model.venueName, 'Grand Crystal Ballroom');
      expect(model.roomLengthM, 44.0);
      expect(model.roomWidthM, 28.0);
      expect(model.calculatedAreaM2, 1232.0);
      expect(model.stage?.boundary.width, 16.0);
      expect(model.stage?.clearanceBuffer.height, 2.0);
      expect(model.seatingBlock?.width, 38.0);
      expect(model.seatingUnits.length, 2);
      expect(model.zones.length, 1);
      expect(model.equipmentZones.length, 2);
      expect(model.equipmentZones.last.type, 'audio_pa');
      expect(model.obstacles.length, 1);
      expect(model.obstacles.first.boundary.x, 10.0);
      expect(model.exits.length, 2);
      expect(model.exits[1].isSubstandard, isTrue);
      expect(model.substandardDoorsCount, 1);
      expect(model.egressRoutes.length, 1);
      expect(model.preliminaryScreeningPassed, isFalse);
    });

    test('parses backend SpatialSvgSerializer SVG output into real geometry', () {
      const svg = '''<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900" data-coordinate-origin="top_left" data-units="meters" data-scale="1m=25px">
  <rect id="room-boundary" x="140" y="150" width="900" height="550" class="room-wall" />
  <g id="circulation-aisles">
    <rect x="565" y="300" width="50" height="300" class="aisle" />
    <text x="590" y="450">Center Aisle (2.00m clear)</text>
  </g>
  <g id="seating-block">
    <rect x="190" y="300" width="800" height="300" class="seating-zone" />
    <rect x="190" y="300" width="375" height="60" class="seating-unit" />
  </g>
  <g id="stage">
    <rect x="390" y="150" width="400" height="125" class="stage-platform" />
    <rect x="390" y="275" width="400" height="37.5" class="stage-buffer" />
  </g>
  <g id="equipment-zones">
    <rect x="540" y="610" width="100" height="45" />
    <text x="590" y="635">FOH Audio Console</text>
  </g>
  <g id="exit-doorways">
    <line x1="560" y1="700" x2="620" y2="700" class="door-compliant" />
    <text x="590" y="722">South Main Exit (2.40m clear)</text>
  </g>
  <g id="candidate-egress-routes">
    <polyline points="590,450 590,700" class="route-candidate" />
    <text x="590" y="570">10m</text>
  </g>
</svg>''';

      final artifact = ProductionArtifact(
        artifactId: 'spatial-layout-wf-svg-v1',
        type: 'spatial_layout',
        title: 'SVG Floorplan',
        summary: '36m x 22m',
        format: 'svg',
        mimeType: 'image/svg+xml',
        content: svg,
        metadata: {
          'venueName': 'Royal Courtyard',
          'workflowId': 'wf-svg',
          'roomLengthM': 36.0,
          'roomWidthM': 22.0,
          'calculatedAreaM2': 792.0,
          'doorsCount': 1,
          'substandardDoorsCount': 0,
        },
        createdAt: '',
        updatedAt: '',
      );

      final model = TechnicalFloorplanModel.fromArtifact(artifact);
      expect(model.isMockFallback, isFalse);
      expect(model.roomLengthM, 36.0);
      expect(model.roomWidthM, 22.0);
      expect(model.stage?.boundary.width, 16.0);
      expect(model.seatingBlock?.width, 32.0);
      expect(model.seatingUnits.length, 1);
      expect(model.zones.length, 1);
      expect(model.equipmentZones.length, 1);
      expect(model.exits.length, 1);
      expect(model.exits.first.clearWidthM, 2.4);
      expect(model.egressRoutes.length, 1);
    });

    test('falls back safely when payload lacks geometry', () {
      final artifact = ProductionArtifact(
        artifactId: 'empty-layout',
        type: 'spatial_layout',
        title: 'Diagnostic',
        summary: 'Missing geometry',
        content: '',
        metadata: {'venueName': 'Unknown Hall'},
        createdAt: '',
        updatedAt: '',
      );

      final model = TechnicalFloorplanModel.fromArtifact(artifact);
      expect(model.isMockFallback, isTrue);
      expect(model.roomLengthM, 30.0);
      expect(model.roomWidthM, 20.0);
      expect(model.exits, isNotEmpty);
    });
  });
}
